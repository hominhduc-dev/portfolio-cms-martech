import { Router } from "express";
import multer from "multer";
import { uploadImageToSupabase } from "../storage";
import { prisma } from "../db";
import { deleteFromSupabase } from "../storage";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
});

router.post("/", upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }

  try {
    const { url, path } = await uploadImageToSupabase(req.file.buffer, req.file.originalname, req.file.mimetype);
    const media = await prisma.media.create({
      data: {
        url,
        path,
        label: typeof req.body?.label === "string" ? req.body.label : undefined,
      },
    });

    res.status(201).json({ url, path, mediaId: media.id });
  } catch (err: unknown) {
    console.error("Upload error", err);
    const message = err instanceof Error ? err.message : "Upload failed";
    res.status(500).json({ error: message });
  }
});

router.get("/", async (_req, res) => {
  const media = await prisma.media.findMany({
    orderBy: { createdAt: "desc" },
    take: 100, // simple cap to avoid huge payload
  });
  res.json({ data: media });
});

router.delete("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (Number.isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const existing = await prisma.media.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: "Media not found" });

  await prisma.$transaction([prisma.media.delete({ where: { id } })]);
  await deleteFromSupabase(existing.path);

  res.json({ success: true });
});

export default router;
