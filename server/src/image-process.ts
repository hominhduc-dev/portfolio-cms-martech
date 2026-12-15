import sharp from "sharp";
import type { AllowedImageType } from "./image-type";

export const MAX_IMAGE_DIMENSION = 2400;

export type ProcessedImage = {
  buffer: Buffer;
  mimetype: AllowedImageType;
  extension: string;
  width: number | null;
  height: number | null;
};

/**
 * Prepares an upload for the web: applies the camera's rotation, drops
 * metadata (EXIF, including GPS location), shrinks anything wider or taller
 * than MAX_IMAGE_DIMENSION and re-encodes it as WebP. GIFs are kept as they
 * are, so animations survive.
 */
export async function optimizeImage(input: Buffer, type: AllowedImageType): Promise<ProcessedImage> {
  if (type === "image/gif") {
    const meta = await sharp(input, { animated: true }).metadata();
    return {
      buffer: input,
      mimetype: type,
      extension: "gif",
      width: meta.width ?? null,
      height: meta.pageHeight ?? meta.height ?? null,
    };
  }

  const { data, info } = await sharp(input, { failOn: "error" })
    .rotate()
    .resize({
      width: MAX_IMAGE_DIMENSION,
      height: MAX_IMAGE_DIMENSION,
      fit: "inside",
      withoutEnlargement: true,
    })
    // PNGs are often screenshots with text: keep them crisper.
    .webp({ quality: type === "image/png" ? 90 : 82, effort: 4 })
    .toBuffer({ resolveWithObject: true });

  return { buffer: data, mimetype: "image/webp", extension: "webp", width: info.width, height: info.height };
}
