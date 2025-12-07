import { Router } from "express";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "../db.ts";
import { signToken } from "../auth.ts";

const router = Router();

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid credentials payload" });
  }

  const { username, password } = parsed.data;
  const user = await prisma.adminUser.findUnique({ where: { username } });

  if (!user) {
    return res.status(401).json({ error: "Invalid username or password" });
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    return res.status(401).json({ error: "Invalid username or password" });
  }

  const token = signToken({ id: user.id, username: user.username });

  return res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
    },
  });
});

export default router;
