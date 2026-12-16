import { Router, type Request, type Response } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "../db.ts";
import {
  clearSessionCookie,
  isCsrfSafe,
  readToken,
  requireAuth,
  setSessionCookie,
  signToken,
  verifyToken,
  type AuthRequest,
} from "../auth.ts";
import { createAttemptLimiter } from "../rate-limit.ts";

const router = Router();

const loginSchema = z.object({
  username: z.string().min(1).max(100),
  password: z.string().min(1).max(200),
});

const WINDOW_MS = 15 * 60 * 1000;
// Per account: stops password guessing even when requests come from many IPs.
const accountLimiter = createAttemptLimiter({ max: 5, windowMs: WINDOW_MS });
// Per client IP: stops one client from spraying guesses across usernames.
const ipLimiter = createAttemptLimiter({ max: 20, windowMs: WINDOW_MS });

// Compared against when the username does not exist, so a wrong username takes
// as long as a wrong password and does not reveal which accounts exist.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

type AdminUserRow = NonNullable<Awaited<ReturnType<typeof prisma.adminUser.findUnique>>>;
// Flat rather than a discriminated union: the server tsconfig is not strict,
// so TypeScript would not narrow a union here.
export type AdminLoginResult = {
  user?: AdminUserRow;
  status?: 400 | 401 | 429;
  error?: string;
  retryAfter?: number;
};

// Shared by the JSON login route and the ChatGPT consent page, so both use the
// same rate limits. It never writes a response: each caller renders its own.
export async function checkAdminLogin(req: Request): Promise<AdminLoginResult> {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return { status: 400, error: "Invalid credentials payload" };
  }

  const { username, password } = parsed.data;
  const accountKey = username.trim().toLowerCase();
  const ipKey = req.ip || "unknown";

  const retryAfter = Math.max(accountLimiter.retryAfter(accountKey), ipLimiter.retryAfter(ipKey));
  if (retryAfter > 0) {
    return {
      status: 429,
      retryAfter,
      error: `Too many failed sign-in attempts. Try again in ${Math.ceil(retryAfter / 60)} minute(s).`,
    };
  }

  const user = await prisma.adminUser.findUnique({ where: { username } });
  const isValid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !isValid) {
    accountLimiter.fail(accountKey);
    ipLimiter.fail(ipKey);
    return { status: 401, error: "Invalid username or password" };
  }

  accountLimiter.reset(accountKey);
  ipLimiter.reset(ipKey);

  return { user };
}

async function verifyAdminLogin(req: Request, res: Response) {
  const result = await checkAdminLogin(req);
  if (result.user) return result.user;
  if (result.retryAfter) res.setHeader("Retry-After", String(result.retryAfter));
  res.status(result.status).json({ error: result.error });
  return null;
}

router.post("/login", async (req, res) => {
  const user = await verifyAdminLogin(req, res);
  if (!user) return;
  setSessionCookie(res, signToken(user));
  return res.json({ user: { id: user.id, username: user.username } });
});

router.get("/me", requireAuth, (req: AuthRequest, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ user: { id: req.user!.sub, username: req.user!.username, chatgptEnabled: Boolean(process.env.MCP_OAUTH_ISSUER) } });
});

export const MIN_PASSWORD_LENGTH = 10;
// bcrypt ignores everything after the first 72 bytes, so a longer password
// would silently match any password that shares its first 72 bytes.
export const MAX_PASSWORD_BYTES = 72;

/** Returns why a new password is refused, or null when it is acceptable. */
export function newPasswordProblem(next: string, current: string, username: string): string | null {
  if (next.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
  if (Buffer.byteLength(next, "utf8") > MAX_PASSWORD_BYTES) return `Use at most ${MAX_PASSWORD_BYTES} bytes (about 72 Latin characters).`;
  if (next.trim() !== next) return "Remove the spaces at the start or end.";
  if (next === current) return "Choose a password different from the current one.";
  if (next.toLowerCase().includes(username.toLowerCase())) return "Do not include the username.";
  if (new Set(next).size < 4) return "Use a less repetitive password.";
  return null;
}

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().max(200),
});

// Wrong current passwords per account: a stolen, still-open session cannot be
// used to guess the password itself.
const passwordLimiter = createAttemptLimiter({ max: 5, windowMs: WINDOW_MS });

// Changing the password signs out every other session (all browsers and
// devices) and keeps this one signed in with a fresh cookie.
router.post("/password", requireAuth, async (req: AuthRequest, res) => {
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload" });
  }
  const { currentPassword, newPassword } = parsed.data;
  const userId = Number(req.user!.sub);
  const key = String(userId);

  const retryAfter = passwordLimiter.retryAfter(key);
  if (retryAfter > 0) {
    res.setHeader("Retry-After", String(retryAfter));
    return res.status(429).json({
      error: `Too many wrong passwords. Try again in ${Math.ceil(retryAfter / 60)} minute(s).`,
    });
  }

  const user = await prisma.adminUser.findUnique({ where: { id: userId } });
  if (!user) {
    clearSessionCookie(res);
    return res.status(401).json({ error: "Unauthorized" });
  }

  // Answered as 400, not 401: the session is fine, only this field is wrong.
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    passwordLimiter.fail(key);
    return res.status(400).json({ error: "The current password is incorrect.", field: "currentPassword" });
  }
  passwordLimiter.reset(key);

  const problem = newPasswordProblem(newPassword, currentPassword, user.username);
  if (problem) {
    return res.status(400).json({ error: problem, field: "newPassword" });
  }

  const updated = await prisma.adminUser.update({
    where: { id: user.id },
    data: { passwordHash: await bcrypt.hash(newPassword, 12), tokenVersion: { increment: 1 } },
  });
  setSessionCookie(res, signToken(updated));
  return res.json({ success: true });
});

// Signing out revokes every session of this account (all browsers and devices).
// It always clears the cookie, even when the session has already expired.
router.post("/logout", async (req, res) => {
  const found = readToken(req);
  if (found && !isCsrfSafe(req, found.via)) {
    return res.status(403).json({ error: "Missing CSRF header" });
  }
  const payload = found ? verifyToken(found.token) : null;
  if (payload && typeof payload.ver === "number") {
    await prisma.adminUser.updateMany({
      where: { id: Number(payload.sub), tokenVersion: payload.ver },
      data: { tokenVersion: { increment: 1 } },
    });
  }
  clearSessionCookie(res);
  res.json({ success: true });
});

router.post("/revoke-chatgpt", requireAuth, async (req: AuthRequest, res) => {
  const { count } = await prisma.oAuthGrant.deleteMany({ where: { adminId: Number(req.user!.sub) } });
  res.json({ count });
});

export default router;
