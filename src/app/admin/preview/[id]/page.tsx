"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import BlogPost, { type Post } from "@/components/BlogPost";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch, PREVIEW_DRAFT_STORAGE_KEY } from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import type { TocItem } from "@/lib/render-post";

type PreviewPayload = {
  post: Omit<Post, "body"> & { status?: "DRAFT" | "PUBLISHED" };
  html: string;
  markdown: string;
  toc: TocItem[];
  readingMinutes?: number;
};

type DraftStorageData = {
  id?: number | null;
  title: string;
  slug: string;
  excerpt?: string;
  body: string;
  tags: string[];
  heroImageUrl?: string;
  featured: boolean;
  status: "DRAFT" | "PUBLISHED";
};

export default function AdminPostPreviewPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params?.id || "";

  const [data, setData] = useState<PreviewPayload | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace("/admin/login");
      return;
    }

    let cancelled = false;

    async function loadPreview() {
      setLoading(true);
      setError("");
      try {
        if (id === "draft") {
          const raw = localStorage.getItem(PREVIEW_DRAFT_STORAGE_KEY);
          if (!raw) {
            throw new Error("No draft preview data found. Open preview from the post editor.");
          }
          const draft = JSON.parse(raw) as DraftStorageData;
          const rendered = await apiFetch<{ html: string; markdown: string; toc: TocItem[]; readingMinutes?: number }>(
            "/admin/posts/preview",
            {
              method: "POST",
              body: JSON.stringify({
                body: draft.body,
                heroImageUrl: draft.heroImageUrl || null,
                title: draft.title || null,
                excerpt: draft.excerpt || null,
              }),
            },
          );
          if (cancelled) return;
          setData({
            post: {
              id: draft.id ?? 0,
              title: draft.title || "Untitled draft",
              slug: draft.slug || "draft-preview",
              excerpt: draft.excerpt || null,
              tags: draft.tags || [],
              heroImageUrl: draft.heroImageUrl || null,
              featured: draft.featured,
              status: draft.status,
              publishedAt: null,
              updatedAt: new Date().toISOString(),
            },
            html: rendered.html,
            markdown: rendered.markdown,
            toc: rendered.toc,
            readingMinutes: rendered.readingMinutes,
          });
          return;
        }

        const result = await apiFetch<PreviewPayload>(
          `/admin/posts/preview?id=${encodeURIComponent(id)}`,
        );
        if (cancelled) return;
        setData(result);
      } catch (err: unknown) {
        if (cancelled) return;
        const message = getErrorMessage(err);
        if (message.toLowerCase().includes("unauthorized")) {
          clearToken();
          router.replace("/admin/login");
          return;
        }
        setError(message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadPreview();
    return () => {
      cancelled = true;
    };
  }, [id, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-muted-foreground">
        Loading preview...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background px-4 text-center">
        <p className="text-destructive text-sm">{error || "Unable to load preview."}</p>
        <Button asChild variant="outline">
          <Link href="/admin">Back to Admin</Link>
        </Button>
      </div>
    );
  }

  return (
    <div>
      <div className="sticky top-0 z-[60] border-b border-amber-500/40 bg-amber-500/15 backdrop-blur px-4 py-2 text-sm">
        <div className="container mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge variant={data.post.status === "PUBLISHED" ? "default" : "secondary"}>
              {data.post.status === "PUBLISHED" ? "Published" : "Draft Preview"}
            </Badge>
            <span className="text-foreground/80">
              {id === "draft"
                ? "Unsaved editor preview (not visible to public)."
                : `Previewing "/blog/${data.post.slug}" (not visible to public if Draft).`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href="/admin">Back to Admin</Link>
            </Button>
            <Button size="sm" variant="secondary" onClick={() => window.close()}>
              Close tab
            </Button>
          </div>
        </div>
      </div>

      <BlogPost data={data.post} toc={data.toc} readingMinutes={data.readingMinutes}>
        {data.html ? (
          <div dangerouslySetInnerHTML={{ __html: data.html }} />
        ) : (
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{data.markdown}</ReactMarkdown>
        )}
      </BlogPost>
    </div>
  );
}
