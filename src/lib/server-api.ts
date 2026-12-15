import { revalidatePath } from "next/cache";

export type RevalidateTarget = "home" | "blog" | "projects" | "sitemap";

export function getBackendApiBase() {
  return (
    process.env.API_URL ||
    process.env.VITE_API_URL ||
    "http://localhost:4000/api"
  ).replace(/\/$/, "");
}

export async function verifyAdminAuth(request: Request) {
  const authorization = request.headers.get("authorization") || "";
  if (!authorization) {
    return { ok: false as const, status: 401, authorization: "" };
  }

  const response = await fetch(`${getBackendApiBase()}/admin/posts?pageSize=1`, {
    headers: { Authorization: authorization },
    cache: "no-store",
  });

  if (!response.ok) {
    return { ok: false as const, status: response.status, authorization };
  }

  return { ok: true as const, status: 200, authorization };
}

export function revalidateTargets(targets: RevalidateTarget[], slug?: string) {
  for (const target of targets) {
    if (target === "home") {
      revalidatePath("/");
    } else if (target === "blog") {
      revalidatePath("/blog");
      revalidatePath("/blog/[slug]", "page");
      if (slug) {
        revalidatePath(`/blog/${slug}`);
      }
    } else if (target === "projects") {
      revalidatePath("/projects");
    } else if (target === "sitemap") {
      revalidatePath("/sitemap.xml");
    }
  }
}
