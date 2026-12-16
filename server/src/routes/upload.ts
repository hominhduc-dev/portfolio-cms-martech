import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { uploadImageToSupabase, deleteFromSupabase } from "../storage";
import { prisma } from "../db";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { isAllowedImageType, sniffImageType } from "../image-type";
import { optimizeImage, type ProcessedImage } from "../image-process";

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

const textField = (value: unknown, max: number) =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;

router.post("/", receiveSingleFile, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }

  // The declared type is only a hint: check the actual bytes.
  const detected = sniffImageType(req.file.buffer);
  if (!detected) {
    return res.status(400).json({ error: `File is not a valid image. Allowed: ${ALLOWED_LIST}.` });
  }

  let image: ProcessedImage;
  try {
    image = await optimizeImage(req.file.buffer, detected);
  } catch {
    return res.status(400).json({ error: "The image could not be read. It may be damaged." });
  }

  const baseName = req.file.originalname.replace(/\.[^.]*$/, "") || "image";
  const filename = `${baseName}.${image.extension}`;

  try {
    const { url, path } = await uploadImageToSupabase(image.buffer, filename, image.mimetype);
    const media = await prisma.media.create({
      data: {
        url,
        path,
        label: textField(req.body?.label, 200) ?? baseName.slice(0, 200),
        alt: textField(req.body?.alt, 500),
        mimeType: image.mimetype,
        width: image.width,
        height: image.height,
        size: image.buffer.length,
      },
    });

    res.status(201).json({
      url,
      path,
      mediaId: media.id,
      media,
      originalSize: req.file.size,
    });
  } catch (err: unknown) {
    console.error("Upload error", err);
    const message = err instanceof Error ? err.message : "Upload failed";
    res.status(500).json({ error: message });
  }
});

function firstString(value: unknown) {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" ? first : "";
}

// ?page=&pageSize=&q= (q searches label, alt text and URL)
router.get("/", async (req, res) => {
  const page = Math.max(parseInt(firstString(req.query.page), 10) || 1, 1);
  const pageSize = Math.min(Math.max(parseInt(firstString(req.query.pageSize), 10) || 24, 1), 60);
  const q = firstString(req.query.q).trim();

  const where: Prisma.MediaWhereInput = q
    ? {
        OR: [
          { label: { contains: q, mode: "insensitive" } },
          { alt: { contains: q, mode: "insensitive" } },
          { url: { contains: q, mode: "insensitive" } },
        ],
      }
    : {};

  const [items, total] = await Promise.all([
    prisma.media.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.media.count({ where }),
  ]);
  res.json({ data: items, meta: { page, pageSize, total } });
});

const patchSchema = z.object({
  label: z.string().max(200).nullable().optional(),
  alt: z.string().max(500).nullable().optional(),
});

router.patch("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid id" });
  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid payload" });

  const existing = await prisma.media.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: "Media not found" });

  const { label, alt } = parsed.data;
  const updated = await prisma.media.update({
    where: { id },
    data: {
      ...(label !== undefined ? { label: label?.trim() || null } : {}),
      ...(alt !== undefined ? { alt: alt?.trim() || null } : {}),
    },
  });
  res.json(updated);
});

export type MediaUsage = {
  posts: { id: number; title: string; slug: string; status: string }[];
  site: string[];
};

/** Where an image URL is used: post covers, OG images, post bodies, site content. */
export async function findMediaUsage(url: string, db = prisma): Promise<MediaUsage> {
  const [posts, contentRows, assets] = await Promise.all([
    db.post.findMany({
      where: { OR: [{ heroImageUrl: url }, { ogImageUrl: url }, { body: { contains: url } }] },
      select: { id: true, title: true, slug: true, status: true },
      orderBy: { updatedAt: "desc" },
    }),
    db.$queryRaw<{ key: string }[]>`SELECT "key" FROM "SiteContent" WHERE strpos("data"::text, ${url}) > 0`,
    db.siteAsset.findMany({ where: { url }, select: { key: true } }),
  ]);
  return {
    posts,
    site: [...contentRows.map((r) => r.key), ...assets.map((a) => `asset:${a.key}`)],
  };
}

router.get("/:id/usage", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid id" });
  const existing = await prisma.media.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: "Media not found" });
  res.json(await findMediaUsage(existing.url));
});

// DELETE /:id refuses (409) while the image is in use, unless ?force=1.
router.delete("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid id" });

  const existing = await prisma.media.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: "Media not found" });

  if (firstString(req.query.force) !== "1") {
    const usage = await findMediaUsage(existing.url);
    if (usage.posts.length || usage.site.length) {
      return res.status(409).json({ error: "This image is still in use.", usage });
    }
  }

  await prisma.media.delete({ where: { id } });
  // Two library entries can point at one file; keep it while another remains.
  const sharedPath = existing.path
    ? await prisma.media.findFirst({ where: { path: existing.path }, select: { id: true } })
    : null;
  if (!sharedPath) await deleteFromSupabase(existing.path);

  res.json({ success: true });
});

export default router;
