import type { Metadata } from "next";

export const getSiteUrl = () => (process.env.SITE_URL || process.env.VITE_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const toAbsoluteUrl = (path: string) => new URL(path, getSiteUrl()).href;

export function metadataFor(title: string, description: string, path: string, image?: string, publishedTime?: string): Metadata {
  const images = [toAbsoluteUrl(image || "/og-image.jpg")];
  return {
    title, description, alternates: { canonical: path },
    openGraph: { title, description, url: path, images, ...(path.startsWith("/blog/") ? { type: "article", publishedTime } : { type: "website" }) },
    twitter: { card: "summary_large_image", title, description, images },
  };
}
