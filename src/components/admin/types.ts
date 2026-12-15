import type { JSONContent } from "novel";

export type PostStatus = "DRAFT" | "PUBLISHED";

/** A post as listed in the admin table (no body). */
export interface PostSummary {
  id: number;
  title: string;
  slug: string;
  excerpt?: string | null;
  tags: string[];
  heroImageUrl?: string | null;
  featured: boolean;
  status: PostStatus;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Post extends PostSummary {
  body: string;
  heroImagePath?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  ogImageUrl?: string | null;
  canonicalUrl?: string | null;
  previousSlugs: string[];
}

export interface PostsResponse {
  data: PostSummary[];
  meta: { page: number; pageSize: number; total: number; published: number; drafts: number };
}

/** What the post editor edits. Strings stay strings so inputs stay controlled. */
export type PostForm = {
  title: string;
  slug: string;
  excerpt: string;
  body: JSONContent | null;
  tags: string[];
  status: PostStatus;
  heroImageUrl: string;
  heroImagePath: string;
  featured: boolean;
  /** ISO string, or "" for "when published". */
  publishedAt: string;
  seoTitle: string;
  seoDescription: string;
  ogImageUrl: string;
  canonicalUrl: string;
};

export interface RevisionSummary {
  id: number;
  createdAt: string;
  title: string;
  status: PostStatus;
  slug: string;
  size: number;
}

export interface Revision {
  id: number;
  createdAt: string;
  data: Partial<Omit<Post, "body">> & { body?: string };
}

export interface Autosave {
  data: Partial<PostForm>;
  baseUpdatedAt: string | null;
  updatedAt: string;
}

export interface MediaItem {
  id: number;
  url: string;
  path?: string | null;
  label?: string | null;
  alt?: string | null;
  mimeType?: string | null;
  width?: number | null;
  height?: number | null;
  size?: number | null;
  createdAt: string;
}

export interface MediaUsage {
  posts: { id: number; title: string; slug: string; status: PostStatus }[];
  site: string[];
}

export interface ProjectItem {
  id: number;
  title: string;
  summary: string;
  year: string;
  role: string;
  tags: string[];
  highlights: string[];
  link?: string | null;
  order?: number;
  published?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ContactMessage {
  id: number;
  name: string;
  email: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}

export interface TagCount {
  tag: string;
  count: number;
}

export type Paged<T> = { data: T[]; meta: { page: number; pageSize: number; total: number } };
