import { NextResponse } from "next/server";
import { z } from "zod";
import { renderPost } from "@/lib/render-post";
import { getBackendApiBase, verifyAdminAuth } from "@/lib/server-api";

const draftPreviewSchema = z.object({
  body: z.string(),
  heroImageUrl: z.string().optional().nullable(),
  title: z.string().optional().nullable(),
  excerpt: z.string().optional().nullable(),
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id")?.trim();
  if (!id) {
    return NextResponse.json({ error: "Missing post id" }, { status: 400 });
  }

  const authorization = request.headers.get("authorization") || "";
  if (!authorization) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const response = await fetch(`${getBackendApiBase()}/admin/posts/${encodeURIComponent(id)}`, {
    headers: { Authorization: authorization },
    cache: "no-store",
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    return NextResponse.json(data || { error: "Failed to load post" }, { status: response.status });
  }

  const { html, markdown, toc, readingMinutes } = renderPost(
    data.body || "",
    data.heroImageUrl || undefined,
    data.title,
    data.excerpt,
  );
  return NextResponse.json({ post: data, html, markdown, toc, readingMinutes });
}

export async function POST(request: Request) {
  const auth = await verifyAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: auth.status });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = draftPreviewSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid preview payload" }, { status: 400 });
  }

  const { html, markdown, toc, readingMinutes } = renderPost(
    parsed.data.body,
    parsed.data.heroImageUrl || undefined,
    parsed.data.title,
    parsed.data.excerpt,
  );
  return NextResponse.json({ html, markdown, toc, readingMinutes });
}
