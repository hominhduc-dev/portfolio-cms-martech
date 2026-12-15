import type { MetadataRoute } from "next";
import { content } from "@/lib/content";
import { toAbsoluteUrl } from "@/lib/seo";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const urls: MetadataRoute.Sitemap = ["/", "/blog", "/projects"].map(path => ({ url: toAbsoluteUrl(path) }));
  for (let page = 1; ; page++) {
    const { data, meta } = await content<{ data: {slug: string; updatedAt: string}[]; meta: {total: number} }>("/posts?pageSize=50&page=" + page);
    for (const post of data) urls.push({ url: toAbsoluteUrl("/blog/" + post.slug), lastModified: post.updatedAt });
    if (!data.length || page * 50 >= meta.total) break;
  }
  return urls;
}
