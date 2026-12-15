import Blog, { type PostsResponse } from "@/components/BlogPage";
import { content } from "@/lib/content";
import { estimatePostReadingMinutes } from "@/lib/render-post";
import { metadataFor } from "@/lib/seo";

export const metadata = metadataFor(
  "Insights | Nhan Ho",
  "Guides on email marketing, automation, CRM and software engineering.",
  "/blog",
);

export default async function BlogPage() {
  const posts = await content<PostsResponse>("/posts");
  return (
    <Blog
      initial={{
        ...posts,
        data: posts.data.map(
          ({ id, title, slug, excerpt, body, tags, heroImageUrl, status, featured, publishedAt, createdAt }) => ({
            id,
            title,
            slug,
            excerpt,
            tags,
            heroImageUrl,
            status,
            featured,
            publishedAt,
            createdAt,
            readingMinutes: estimatePostReadingMinutes(body || ""),
          }),
        ),
      }}
    />
  );
}
