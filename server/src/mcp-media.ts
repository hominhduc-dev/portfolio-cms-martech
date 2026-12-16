import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { sniffImageType } from "./image-type.ts";
import { optimizeImage } from "./image-process.ts";
import { uploadImageToSupabase, deleteFromSupabase } from "./storage.ts";
import { findMediaUsage } from "./routes/upload.ts";
import { guarded, result, failure, type Access } from "./mcp-common.ts";
import { downloadPublicFile } from "./mcp-net.ts";

export const mediaStorage = { upload: uploadImageToSupabase, remove: deleteFromSupabase, download: downloadPublicFile };
const maxBytes = 8 * 1024 * 1024;
// Shape ChatGPT sends for a tool parameter listed in _meta["openai/fileParams"]:
// all four properties declared, only download_url and file_id required.
const chatgptFile = z.object({
  download_url: z.string().url().max(4000),
  file_id: z.string().min(1).max(300),
  mime_type: z.string().max(200).optional(),
  file_name: z.string().max(300).optional(),
});
const baseName = (value: string) =>
  value.split(/[\\/]/).pop()!.replace(/\.[^.]*$/, "").trim().replace(/[^\p{L}\p{N}._-]+/gu, "-").slice(0, 150) || "image";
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
    description: "Upload a public JPEG, PNG, GIF, WebP or AVIF up to 8 MiB to the Media Library. " +
      "In ChatGPT, pass an attached or generated image as `file` (preferred: the server downloads it, nothing is re-encoded in the chat). " +
      "Other clients may send raw `base64` without a data URI prefix instead. Supply exactly one. " +
      "Returns the public url, usable with update_post_hero_image. The URL is public immediately, even for drafts.",
    inputSchema: {
      file: chatgptFile.optional().describe("Image file from the conversation (ChatGPT file parameter)."),
      base64: z.string().min(4).max(4 * Math.ceil(maxBytes / 3)).optional(),
      filename: z.string().trim().min(1).max(180).regex(/^[^\\/]+$/).optional()
        .describe("Name for the stored file. Defaults to the attached file's name."),
      ...metadata,
    },
    _meta: { "openai/fileParams": ["file"] },
  }, ({ file, filename, base64, label, alt }) => guarded(async () => {
    if (!file === !base64) return failure("Supply exactly one of file or base64.");
    let bytes: Buffer;
    if (file) {
      bytes = await storage.download(file.download_url, maxBytes);
    } else {
      bytes = Buffer.from(base64!, "base64");
      if (bytes.length > maxBytes || bytes.toString("base64") !== base64) return failure("Invalid base64 or image exceeds 8 MiB.");
    }
    const type = sniffImageType(bytes);
    if (!type) return failure("Unsupported image type.");
    const image = await optimizeImage(bytes, type).catch(() => null);
    if (!image) return failure("Unable to decode image.");
    const name = baseName(filename ?? file?.file_name ?? "image");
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
