import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";

const base = (process.env.API_URL || process.env.VITE_API_URL || "http://localhost:4000/api").replace(/\/$/, "");

export const content = cache(async <T,>(path: string): Promise<T> => {
  const res = await fetch(base + path, { next: { revalidate: 60 } });
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error("Content API returned " + res.status);
  return res.json();
});

/**
 * Loads a published post by slug. An old slug of a renamed post answers with
 * a permanent redirect to the post's current URL.
 */
export const postBySlug = cache(async <T,>(slug: string): Promise<T> => {
  const res = await fetch(base + "/posts/" + encodeURIComponent(slug), { next: { revalidate: 60 } });
  if (res.status === 404) {
    const body = (await res.json().catch(() => null)) as { redirectTo?: string } | null;
    if (body?.redirectTo && body.redirectTo !== slug) {
      permanentRedirect("/blog/" + encodeURIComponent(body.redirectTo));
    }
    notFound();
  }
  if (!res.ok) throw new Error("Content API returned " + res.status);
  return res.json();
});

/**
 * Slugs of every published post, for prerendering. Answers [] when the API is
 * unreachable, so a build never fails on it: the pages then render on their
 * first visit and are cached from there.
 */
export async function publishedSlugs(): Promise<string[]> {
  const slugs: string[] = [];
  try {
    for (let page = 1; page <= 40; page++) {
      const res = await fetch(base + "/posts?summary=1&pageSize=50&page=" + page, { next: { revalidate: 60 } });
      if (!res.ok) break;
      const { data, meta } = (await res.json()) as { data: { slug: string }[]; meta: { total: number } };
      slugs.push(...data.map((post) => post.slug));
      if (!data.length || page * 50 >= meta.total) break;
    }
  } catch {
    // Offline build: no prerendered posts.
  }
  return slugs;
}

/** A post as the public list returns it (no body). */
export type PostCard = {
  id: number;
  title: string;
  slug: string;
  excerpt?: string | null;
  tags: string[];
  heroImageUrl?: string | null;
  status: "DRAFT" | "PUBLISHED";
  featured: boolean;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  readingMinutes?: number;
  canonicalUrl?: string | null;
  body?: string;
};

/** Every published post, 50 per request, for the sitemap and tag pages. */
export const allPublishedPosts = cache(async (): Promise<PostCard[]> => {
  const posts: PostCard[] = [];
  for (let page = 1; page <= 40; page++) {
    const { data, meta } = await content<{ data: PostCard[]; meta: { total: number } }>("/posts?pageSize=50&page=" + page);
    posts.push(...data);
    if (!data.length || page * 50 >= meta.total) break;
  }
  return posts;
});

/** JSON from the content API, or null when it answers 404 (for route handlers). */
export async function contentOrNull<T>(path: string): Promise<T | null> {
  const res = await fetch(base + path, { next: { revalidate: 60 } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Content API returned " + res.status);
  return res.json();
}
