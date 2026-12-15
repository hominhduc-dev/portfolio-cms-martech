import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { uploadImageToSupabase, deleteFromSupabase } from "../storage";
import { prisma } from "../db";
import { ALLOWED_IMAGE_TYPES, isAllowedImageType, sniffImageType } from "../image-type";

const router = Router();
const MAX_UPLOAD_MB = 8;
const ALLOWED_LIST = "JPEG, PNG, GIF, WebP, AVIF";

class UploadRejected extends Error {}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (isAllowedImageType(file.mimetype)) return cb(null, true);
    cb(new UploadRejected(`Unsupported file type. Allowed: ${ALLOWED_LIST}.`));
  },
});

// Turns multer's errors into 400/413 JSON answers instead of a generic 500.
function receiveSingleFile(req: Request, res: Response, next: NextFunction) {
  upload.single("file")(req, res, (err: unknown) => {
    if (!err) return next();
    if (err instanceof UploadRejected) return res.status(400).json({ error: err.message });
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ error: `File is too large (max ${MAX_UPLOAD_MB} MB).` });
      }
      return res.status(400).json({ error: err.message });
    }
    next(err);
  });
}

router.post("/", receiveSingleFile, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }

  // The declared type is only a hint: check the actual bytes.
  const detected = sniffImageType(req.file.buffer);
  if (!detected) {
    return res.status(400).json({ error: `File is not a valid image. Allowed: ${ALLOWED_LIST}.` });
  }
  const baseName = req.file.originalname.replace(/\.[^.]*$/, "") || "image";
  const filename = `${baseName}.${ALLOWED_IMAGE_TYPES[detected]}`;

  try {
    const { url, path } = await uploadImageToSupabase(req.file.buffer, filename, detected);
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
