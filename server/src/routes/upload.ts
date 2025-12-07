import { Router } from "express";
import multer from "multer";
import { uploadImageToSupabase } from "../storage";
import { prisma } from "../db";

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
        label: req.body?.label,
      },
    });

    res.status(201).json({ url, path, mediaId: media.id });
  } catch (err: unknown) {
    console.error("Upload error", err);
    const message = err instanceof Error ? err.message : "Upload failed";
    res.status(500).json({ error: message });
  }
});

export default router;
