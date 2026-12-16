import type { MetadataRoute } from "next";
import { getSiteUrl, isIndexable, toAbsoluteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  if (!isIndexable()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // JSON endpoints and the dev-only preview are not pages. /admin is left
      // crawlable on purpose: its pages answer noindex, which a crawler can
      // only see if it may fetch them.
      disallow: ["/api/", "/story-preview"],
    },
    sitemap: toAbsoluteUrl("/sitemap.xml"),
    host: getSiteUrl(),
  };
}
