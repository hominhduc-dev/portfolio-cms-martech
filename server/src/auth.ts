import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "./env.ts";
import { prisma } from "./db.ts";

export interface AuthPayload {
  sub: number;
  username: string;
  /** Must match AdminUser.tokenVersion; bumping the column revokes every session. */
  ver: number;
}

export interface AuthRequest extends Request {
  user?: AuthPayload;
}

export const SESSION_COOKIE = "admin_session";
export const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Cookie-authenticated requests that change data must carry this header.
 * A cross-site form or <img> cannot set it, and a cross-origin fetch that sets
 * it needs a CORS preflight, which our CORS policy refuses.
 */
export const CSRF_HEADER = "x-requested-with";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function signToken(user: { id: number; username: string; tokenVersion: number }) {
  return jwt.sign({ sub: user.id, username: user.username, ver: user.tokenVersion }, env.JWT_SECRET, {
    expiresIn: Math.floor(SESSION_MAX_AGE_MS / 1000),
  });
}

/** Returns the token's payload, or null when it is malformed, forged or expired. */
export function verifyToken(token: string): AuthPayload | null {
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as unknown as AuthPayload;
    return typeof payload === "object" && payload ? payload : null;
  } catch {
    return null;
  }
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    const name = part.slice(0, eq).trim();
    if (!name || name in out) continue;
    const raw = part.slice(eq + 1).trim();
    try {
      out[name] = decodeURIComponent(raw);
    } catch {
      out[name] = raw;
    }
  }
  return out;
}

export function readToken(req: Request): { token: string; via: "cookie" | "header" } | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice("Bearer ".length).trim();
    if (token) return { token, via: "header" };
  }
  const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
  return token ? { token, via: "cookie" } : null;
}

const cookieOptions = () => ({
  httpOnly: true,
  secure: env.COOKIE_SECURE ?? process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/api",
});

export function setSessionCookie(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(), maxAge: SESSION_MAX_AGE_MS });
}

export function clearSessionCookie(res: Response) {
  res.clearCookie(SESSION_COOKIE, cookieOptions());
}

type TokenVersionLookup = (userId: number) => Promise<number | null>;

export function isCsrfSafe(req: Request, via: "cookie" | "header") {
  return via === "header" || SAFE_METHODS.has(req.method) || Boolean(req.get(CSRF_HEADER));
}

export function createRequireAuth(getTokenVersion: TokenVersionLookup) {
  return async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
    const found = readToken(req);
    if (!found) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    if (!isCsrfSafe(req, found.via)) {
      return res.status(403).json({ error: "Missing CSRF header" });
    }

    const payload = verifyToken(found.token);
    if (!payload) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    try {
      const current = await getTokenVersion(Number(payload.sub));
      // Tokens issued before versioning carry no "ver": treat them as revoked.
      if (current === null || typeof payload.ver !== "number" || current !== payload.ver) {
        return res.status(401).json({ error: "Unauthorized" });
      }
    } catch (err) {
      return next(err);
    }

    req.user = payload;
    next();
  };
}

export const requireAuth = createRequireAuth(async (userId) => {
  if (!Number.isInteger(userId)) return null;
  const user = await prisma.adminUser.findUnique({ where: { id: userId }, select: { tokenVersion: true } });
  return user?.tokenVersion ?? null;
});
