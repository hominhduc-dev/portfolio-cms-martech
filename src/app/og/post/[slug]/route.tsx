import { contentOrNull, publishedSlugs } from "@/lib/content";
import { ogCard } from "@/lib/og";
import { estimatePostReadingMinutes } from "@/lib/render-post";

type Post = { title: string; tags: string[]; publishedAt?: string | null; body?: string; readingMinutes?: number };

export const revalidate = 3600;
export async function generateStaticParams() {
  return (await publishedSlugs()).map((slug) => ({ slug }));
}

const formatDate = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString("en-US", { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" }) : "";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const post = await contentOrNull<Post>("/posts/" + encodeURIComponent((await params).slug));
  if (!post) return new Response("Not found", { status: 404 });
  const minutes = post.readingMinutes ?? (post.body ? estimatePostReadingMinutes(post.body) : 0);
  return ogCard({
    kicker: post.tags.slice(0, 2).join(" · ") || "Insights",
    title: post.title,
    meta: [minutes ? `${minutes} min read` : "", formatDate(post.publishedAt)].filter(Boolean).join(" · "),
  });
}
