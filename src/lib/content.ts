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
