import type { PostsResponse } from "@/components/BlogPage";
import type { PostCard } from "@/lib/content";
import { estimatePostReadingMinutes } from "@/lib/reading-time";

/** What the post list needs of each post: no body, no SEO fields. */
export function toListResponse(posts: PostCard[], meta?: PostsResponse["meta"]): PostsResponse {
  return {
    meta: meta ?? { page: 1, pageSize: posts.length, total: posts.length },
    data: posts.map(({ id, title, slug, excerpt, body, readingMinutes, tags, heroImageUrl, status, featured, publishedAt, createdAt }) => ({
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
      // The API sends readingMinutes; an older API sends the body instead.
      readingMinutes: readingMinutes ?? estimatePostReadingMinutes(body || ""),
    })),
  };
}
