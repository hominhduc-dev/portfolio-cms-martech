import type { MetadataRoute } from "next";
import { allPublishedPosts, content, type PostCard } from "@/lib/content";
import { MIN_INDEXED_TAG_POSTS, collectTags } from "@/lib/tags";
import { escapeXml } from "@/lib/rss";
import { toAbsoluteUrl } from "@/lib/seo";

type ProjectsResponse = { data: { updatedAt?: string }[] };

const latest = (dates: (string | null | undefined)[]) =>
  dates.filter((d): d is string => Boolean(d)).sort().at(-1);

/**
 * Next writes sitemap values into the XML as they are, without escaping, so a
 * cover image such as "photo.jpg?w=1200&q=80" would break the whole file
 * ("EntityRef: expecting ';'") and search engines would drop it.
 */
const xmlUrl = (path: string) => escapeXml(toAbsoluteUrl(path));

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // An unreachable API still yields the static pages instead of a failed sitemap.
  const [posts, projects] = await Promise.all([
    allPublishedPosts().catch(() => [] as PostCard[]),
    content<ProjectsResponse>("/projects").then((r) => r.data).catch(() => []),
  ]);

  const postUrls: MetadataRoute.Sitemap = posts
    // A post whose canonical URL is another page is not this site's to list.
    .filter((post) => !post.canonicalUrl || post.canonicalUrl === toAbsoluteUrl("/blog/" + post.slug))
    .map((post) => ({
      url: xmlUrl("/blog/" + post.slug),
      lastModified: post.updatedAt || post.publishedAt || undefined,
      changeFrequency: "monthly",
      priority: 0.7,
      ...(post.heroImageUrl ? { images: [xmlUrl(post.heroImageUrl)] } : {}),
    }));
  const newestPost = latest(posts.map((p) => p.updatedAt || p.publishedAt));
  // Only tag pages that are indexed (see the tag page's robots metadata).
  const tagUrls: MetadataRoute.Sitemap = collectTags(posts)
    .filter((tag) => tag.count >= MIN_INDEXED_TAG_POSTS)
    .map((tag) => ({
      url: xmlUrl(`/blog/tag/${tag.slug}`),
      lastModified: tag.lastModified,
      changeFrequency: "weekly",
      priority: 0.5,
    }));

  return [
    { url: xmlUrl("/"), lastModified: newestPost, changeFrequency: "weekly", priority: 1 },
    { url: xmlUrl("/blog"), lastModified: newestPost, changeFrequency: "weekly", priority: 0.8 },
    { url: xmlUrl("/projects"), lastModified: latest(projects.map((p) => p.updatedAt)), changeFrequency: "monthly", priority: 0.6 },
    ...postUrls,
    ...tagUrls,
  ];
}
