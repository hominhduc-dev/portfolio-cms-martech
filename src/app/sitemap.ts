import type { MetadataRoute } from "next";
import { content } from "@/lib/content";
import { toAbsoluteUrl } from "@/lib/seo";

type PostEntry = {
  slug: string;
  updatedAt: string;
  publishedAt?: string | null;
  heroImageUrl?: string | null;
  canonicalUrl?: string | null;
};
type ProjectsResponse = { data: { updatedAt?: string }[] };

const latest = (dates: (string | null | undefined)[]) =>
  dates.filter((d): d is string => Boolean(d)).sort().at(-1);

async function publishedPosts(): Promise<PostEntry[]> {
  const posts: PostEntry[] = [];
  for (let page = 1; page <= 40; page++) {
    const { data, meta } = await content<{ data: PostEntry[]; meta: { total: number } }>("/posts?pageSize=50&page=" + page);
    posts.push(...data);
    if (!data.length || page * 50 >= meta.total) break;
  }
  return posts;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // An unreachable API still yields the static pages instead of a failed sitemap.
  const [posts, projects] = await Promise.all([
    publishedPosts().catch(() => [] as PostEntry[]),
    content<ProjectsResponse>("/projects").then((r) => r.data).catch(() => []),
  ]);

  const postUrls: MetadataRoute.Sitemap = posts
    // A post whose canonical URL is another page is not this site's to list.
    .filter((post) => !post.canonicalUrl || post.canonicalUrl === toAbsoluteUrl("/blog/" + post.slug))
    .map((post) => ({
      url: toAbsoluteUrl("/blog/" + post.slug),
      lastModified: post.updatedAt || post.publishedAt || undefined,
      changeFrequency: "monthly",
      priority: 0.7,
      ...(post.heroImageUrl ? { images: [toAbsoluteUrl(post.heroImageUrl)] } : {}),
    }));
  const newestPost = latest(posts.map((p) => p.updatedAt || p.publishedAt));

  return [
    { url: toAbsoluteUrl("/"), lastModified: newestPost, changeFrequency: "weekly", priority: 1 },
    { url: toAbsoluteUrl("/blog"), lastModified: newestPost, changeFrequency: "weekly", priority: 0.8 },
    { url: toAbsoluteUrl("/projects"), lastModified: latest(projects.map((p) => p.updatedAt)), changeFrequency: "monthly", priority: 0.6 },
    ...postUrls,
  ];
}
