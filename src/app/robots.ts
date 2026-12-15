import { toAbsoluteUrl } from "@/lib/seo";
export default function robots() {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: toAbsoluteUrl("/sitemap.xml") };
}
