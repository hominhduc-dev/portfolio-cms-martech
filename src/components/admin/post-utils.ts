import type { JSONContent } from "novel";
import type { Post, PostForm } from "./types";

export const emptyDoc: JSONContent = { type: "doc", content: [{ type: "paragraph", content: [] }] };

export const emptyPostForm: PostForm = {
  title: "",
  slug: "",
  excerpt: "",
  body: null,
  tags: [],
  status: "DRAFT",
  heroImageUrl: "",
  heroImagePath: "",
  featured: false,
  publishedAt: "",
  seoTitle: "",
  seoDescription: "",
  ogImageUrl: "",
  canonicalUrl: "",
};

export const hasRichContent = (doc?: JSONContent | null): boolean => {
  if (!doc) return false;
  if (doc.type === "image" || doc.type === "youtube") return true;
  if (typeof doc.text === "string" && doc.text.trim().length > 0) return true;
  return Array.isArray(doc.content) && doc.content.some((c) => hasRichContent(c));
};

/** Stable string for "has this form changed?" checks. */
export const serializePostForm = (value: PostForm) =>
  JSON.stringify({ ...value, body: hasRichContent(value.body) ? value.body : null });

export const slugifyTitle = (value: string) =>
  value
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");

export const toJsonContent = (input: unknown): JSONContent => {
  if (!input) return emptyDoc;
  if (typeof input === "string") {
    try {
      return JSON.parse(input) as JSONContent;
    } catch {
      return emptyDoc;
    }
  }
  return (input as JSONContent) || emptyDoc;
};

const nodeText = (node?: JSONContent): string => {
  if (!node) return "";
  if (typeof node.text === "string") return node.text;
  if (Array.isArray(node.content)) return node.content.map((child) => nodeText(child)).join("");
  return "";
};

const normalizeComparable = (value?: string | null) => (value || "").replace(/\s+/g, " ").trim().toLowerCase();

/**
 * Older posts repeat the title (and excerpt) as the first blocks of the body.
 * The editor shows those in their own fields, so drop the duplicates.
 */
export const extractBodyForEditor = (doc: JSONContent, title?: string | null, excerpt?: string | null): JSONContent => {
  const blocks = Array.isArray(doc.content) ? [...doc.content] : [];
  const normTitle = normalizeComparable(title);
  const normExcerpt = normalizeComparable(excerpt);
  let titleMatched = false;
  let excerptChecked = false;
  const cleaned: JSONContent[] = [];

  for (const block of blocks) {
    const text = normalizeComparable(nodeText(block));
    if (text.length > 0) {
      if (!titleMatched && normTitle && text === normTitle && cleaned.length === 0) {
        titleMatched = true;
        continue;
      }
      if (titleMatched && !excerptChecked) {
        excerptChecked = true;
        if (normExcerpt && text === normExcerpt) continue;
      }
    }
    cleaned.push(block);
  }

  return cleaned.length > 0 ? { type: "doc", content: cleaned } : emptyDoc;
};

type PostLike = Partial<Omit<Post, "body">> & { body?: string | null };

export const postToForm = (post: PostLike): PostForm => ({
  title: post.title ?? "",
  slug: post.slug ?? "",
  excerpt: post.excerpt ?? "",
  body: extractBodyForEditor(toJsonContent(post.body), post.title, post.excerpt),
  tags: post.tags ?? [],
  status: post.status ?? "DRAFT",
  heroImageUrl: post.heroImageUrl ?? "",
  heroImagePath: post.heroImagePath ?? "",
  featured: post.featured ?? false,
  publishedAt: post.publishedAt ?? "",
  seoTitle: post.seoTitle ?? "",
  seoDescription: post.seoDescription ?? "",
  ogImageUrl: post.ogImageUrl ?? "",
  canonicalUrl: post.canonicalUrl ?? "",
});

/** The request body for creating or updating a post. */
export const formToPayload = (form: PostForm, status: Post["status"]) => ({
  title: form.title.trim(),
  slug: form.slug.trim() || undefined,
  excerpt: form.excerpt.trim(),
  body: JSON.stringify(toJsonContent(form.body)),
  tags: form.tags,
  status,
  heroImageUrl: form.heroImageUrl.trim() || null,
  heroImagePath: form.heroImagePath || null,
  featured: form.featured,
  // Empty means "now" on first publish; the server keeps an existing date.
  publishedAt: status === "PUBLISHED" && form.publishedAt ? form.publishedAt : undefined,
  seoTitle: form.seoTitle.trim() || null,
  seoDescription: form.seoDescription.trim() || null,
  ogImageUrl: form.ogImageUrl.trim() || null,
  canonicalUrl: form.canonicalUrl.trim() || null,
});

export const isScheduled = (post: { status: string; publishedAt?: string | null }, now = Date.now()) =>
  post.status === "PUBLISHED" && !!post.publishedAt && new Date(post.publishedAt).getTime() > now;

/** "2026-12-15T09:30" for <input type="datetime-local"> from an ISO string. */
export const toLocalInputValue = (iso: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const fromLocalInputValue = (value: string) => {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
};

export const formatTime = (iso: string | Date) =>
  new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export const formatDateTime = (iso: string | Date) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

export const formatBytes = (bytes?: number | null) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};
