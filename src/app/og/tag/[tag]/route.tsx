import { allPublishedPosts } from "@/lib/content";
import { ogCard } from "@/lib/og";
import { collectTags } from "@/lib/tags";

export const revalidate = 3600;
export async function generateStaticParams() {
  const posts = await allPublishedPosts().catch(() => []);
  return collectTags(posts).map(({ slug }) => ({ tag: slug }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ tag: string }> }) {
  const slug = (await params).tag;
  const tag = collectTags(await allPublishedPosts()).find((t) => t.slug === slug);
  if (!tag) return new Response("Not found", { status: 404 });
  return ogCard({
    kicker: "Topic",
    title: `${tag.name}: guides & articles`,
    meta: `${tag.count} article${tag.count === 1 ? "" : "s"}`,
  });
}
