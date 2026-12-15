import { Router } from "express";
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

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid credentials payload" });
  }

  const { username, password } = parsed.data;
  const accountKey = username.trim().toLowerCase();
  const ipKey = req.ip || "unknown";

  const retryAfter = Math.max(accountLimiter.retryAfter(accountKey), ipLimiter.retryAfter(ipKey));
  if (retryAfter > 0) {
    res.setHeader("Retry-After", String(retryAfter));
    return res.status(429).json({
      error: `Too many failed sign-in attempts. Try again in ${Math.ceil(retryAfter / 60)} minute(s).`,
    });
  }

  const user = await prisma.adminUser.findUnique({ where: { username } });
  const isValid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !isValid) {
    accountLimiter.fail(accountKey);
    ipLimiter.fail(ipKey);
    return res.status(401).json({ error: "Invalid username or password" });
  }

  accountLimiter.reset(accountKey);
  ipLimiter.reset(ipKey);

  setSessionCookie(res, signToken(user));
  return res.json({ user: { id: user.id, username: user.username } });
});

router.get("/me", requireAuth, (req: AuthRequest, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ user: { id: req.user!.sub, username: req.user!.username } });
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

export default router;
