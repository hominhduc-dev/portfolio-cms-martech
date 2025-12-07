import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { sendContactEmail } from "../email";

const router = Router();

const contactSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  message: z.string().min(1),
});

router.post("/", async (req, res) => {
  const parsed = contactSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
  }

  const saved = await prisma.contactMessage.create({
    data: parsed.data,
  });

  try {
    await sendContactEmail(parsed.data);
  } catch (err) {
    console.error("Email send failed", err);
  }

  res.status(201).json({ success: true, id: saved.id });
});

export default router;
