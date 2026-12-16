import { content } from "@/lib/content";
import { renderRss } from "@/lib/rss";
import { FEED_PATH, SITE_NAME, toAbsoluteUrl, toDescription } from "@/lib/seo";

type FeedPost = {
  title: string;
  slug: string;
  excerpt?: string | null;
  seoDescription?: string | null;
  publishedAt?: string | null;
  tags: string[];
  heroImageUrl?: string | null;
};

// Rebuilt at most every 10 minutes; the content fetch has its own cache too.
export const revalidate = 600;

export async function GET() {
  const { data } = await content<{ data: FeedPost[] }>("/posts?pageSize=50");
  const items = [...data]
    // The API lists featured posts first; a feed is newest first.
    .sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || ""))
    .map((post) => ({
      title: post.title,
      url: toAbsoluteUrl("/blog/" + post.slug),
      description: toDescription(post.seoDescription || post.excerpt, 400),
      publishedAt: post.publishedAt,
      categories: post.tags,
      imageUrl: post.heroImageUrl ? toAbsoluteUrl(post.heroImageUrl) : null,
    }));
  const xml = renderRss({
    title: `${SITE_NAME} — Insights`,
    description: "Practical guides on email marketing, CRM systems, n8n automation and software engineering.",
    siteUrl: toAbsoluteUrl("/blog"),
    feedUrl: toAbsoluteUrl(FEED_PATH),
    items,
  });
  return new Response(xml, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
