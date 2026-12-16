import { revalidatePath } from "next/cache";

export type RevalidateTarget = "home" | "blog" | "projects" | "sitemap";

export function getBackendApiBase() {
  return (
    process.env.API_URL ||
    process.env.VITE_API_URL ||
    "http://localhost:4000/api"
  ).replace(/\/$/, "");
}

/**
 * Headers that carry the admin's credentials from an incoming request on to the
 * backend: the session cookie (or a bearer token) plus the CSRF header.
 */
export function forwardAuthHeaders(request: Request): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const name of ["authorization", "cookie", "x-requested-with"]) {
    const value = request.headers.get(name);
    if (value) headers[name] = value;
  }
  return headers;
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export async function verifyAdminAuth(request: Request) {
  const headers = forwardAuthHeaders(request);
  if (!headers.authorization && !headers.cookie) {
    return { ok: false as const, status: 401 };
  }
  // Same CSRF rule as the backend: a cookie-authenticated write needs the header.
  if (!headers.authorization && !SAFE_METHODS.has(request.method) && !headers["x-requested-with"]) {
    return { ok: false as const, status: 403 };
  }

  const response = await fetch(`${getBackendApiBase()}/auth/me`, {
    headers,
    cache: "no-store",
  });

  if (!response.ok) {
    return { ok: false as const, status: response.status };
  }

  return { ok: true as const, status: 200 };
}

export function revalidateTargets(targets: RevalidateTarget[], slugs: string | string[] = []) {
  const slugList = Array.isArray(slugs) ? slugs : [slugs];
  for (const target of targets) {
    if (target === "home") {
      revalidatePath("/");
      revalidatePath("/og/home");
    } else if (target === "blog") {
      revalidatePath("/blog");
      revalidatePath("/blog/[slug]", "page");
      revalidatePath("/feed.xml");
      revalidatePath("/blog/tag/[tag]", "page");
      for (const slug of slugList) {
        if (!slug) continue;
        revalidatePath(`/blog/${slug}`);
        revalidatePath(`/og/post/${slug}`);
      }
    } else if (target === "projects") {
      revalidatePath("/projects");
    } else if (target === "sitemap") {
      revalidatePath("/sitemap.xml");
    }
  }
}
