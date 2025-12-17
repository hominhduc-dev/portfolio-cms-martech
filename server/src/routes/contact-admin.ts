import { Router } from "express";
import { prisma } from "../db";

const router = Router();

// List latest contact messages
router.get("/", async (_req, res) => {
  const items = await prisma.contactMessage.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  res.json({ data: items });
});

// Delete a contact message
router.delete("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (Number.isNaN(id)) {
    return res.status(400).json({ error: "Invalid id" });
  }
  await prisma.contactMessage.delete({ where: { id } });
  res.json({ success: true });
});

export default router;
