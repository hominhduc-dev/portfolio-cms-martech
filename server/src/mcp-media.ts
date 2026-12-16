import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { sniffImageType } from "./image-type.ts";
import { optimizeImage } from "./image-process.ts";
import { uploadImageToSupabase, deleteFromSupabase } from "./storage.ts";
import { findMediaUsage } from "./routes/upload.ts";
import { guarded, result, failure, type Access } from "./mcp-common.ts";

export const mediaStorage = { upload: uploadImageToSupabase, remove: deleteFromSupabase };
const maxBytes = 8 * 1024 * 1024;
const id = z.number().int().positive();
const metadata = {
  label: z.string().trim().max(200).nullable().optional(),
  alt: z.string().trim().max(500).nullable().optional(),
};

export function registerMedia(server: McpServer, access: Access, db: PrismaClient, storage: typeof mediaStorage) {
  server.registerTool("list_media", {
    description: "Search Media Library by label or alt text. Returns up to 20 images, newest first.",
    inputSchema: { query: z.string().trim().max(200).optional(), offset: z.number().int().min(0).default(0) },
  }, ({ query, offset }) => guarded(async () => result(await db.media.findMany({
    where: query ? { OR: [
      { label: { contains: query, mode: "insensitive" } },
      { alt: { contains: query, mode: "insensitive" } },
    ] } : undefined,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: offset, take: 20,
  }))));
  server.registerTool("get_media", {
    description: "Read the public URL, dimensions, label and alt text for one library image.", inputSchema: { id },
  }, ({ id }) => guarded(async () => {
    const media = await db.media.findUnique({ where: { id } });
    return media ? result(media) : failure("Media not found.");
  }));
  server.registerTool("get_media_usage", {
    description: "Find posts, site assets and landing settings referencing a library image.", inputSchema: { id },
  }, ({ id }) => guarded(async () => {
    const media = await db.media.findUnique({ where: { id } });
    return media ? result(await findMediaUsage(media.url, db)) : failure("Media not found.");
  }));
  server.registerTool("upload_image", {
    description: "Upload a public JPEG, PNG, GIF, WebP or AVIF up to 8 MiB. Supply raw base64 without data URI prefix. URL becomes public immediately, even for drafts.",
    inputSchema: {
      filename: z.string().trim().min(1).max(180).regex(/^[^\\/]+$/),
      base64: z.string().min(4).max(4 * Math.ceil(maxBytes / 3)),
      ...metadata,
    },
  }, ({ filename, base64, label, alt }) => guarded(async () => {
    const bytes = Buffer.from(base64, "base64");
    if (bytes.length > maxBytes || bytes.toString("base64") !== base64) return failure("Invalid base64 or image exceeds 8 MiB.");
    const type = sniffImageType(bytes);
    if (!type) return failure("Unsupported image type.");
    const image = await optimizeImage(bytes, type).catch(() => null);
    if (!image) return failure("Unable to decode image.");
    const name = filename.replace(/\.[^.]*$/, "") || "image";
    const stored = await storage.upload(image.buffer, name + "." + image.extension, image.mimetype);
    try {
      return result(await db.media.create({ data: {
        ...stored, label: label || name, alt: alt || null, mimeType: image.mimetype,
        width: image.width, height: image.height, size: image.buffer.length,
      } }));
    } catch (error) {
      await storage.remove(stored.path);
      throw error;
    }
  }));
  if (access !== "publish") return;
  server.registerTool("update_media", {
    description: "Edit shared library label or alt text. Use null to clear a field.",
    inputSchema: { id, ...metadata },
  }, ({ id, label, alt }) => guarded(async () => {
    if (label === undefined && alt === undefined) return failure("Supply label or alt.");
    const media = await db.media.updateMany({
      where: { id }, data: {
        ...(label !== undefined && { label: label || null }),
        ...(alt !== undefined && { alt: alt || null }),
      },
    });
    return media.count ? result({ id, updated: true }) : failure("Media not found.");
  }));
}
