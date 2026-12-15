"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type {
  Autosave,
  ContactMessage,
  MediaItem,
  MediaUsage,
  Paged,
  Post,
  PostsResponse,
  ProjectItem,
  Revision,
  RevisionSummary,
  TagCount,
} from "./types";

export const adminKeys = {
  all: ["admin"] as const,
  posts: () => [...adminKeys.all, "posts"] as const,
  postList: (params: PostListParams) => [...adminKeys.posts(), "list", params] as const,
  post: (id: number) => [...adminKeys.posts(), "detail", id] as const,
  revisions: (id: number) => [...adminKeys.posts(), "revisions", id] as const,
  autosave: (key: string) => [...adminKeys.posts(), "autosave", key] as const,
  tags: () => [...adminKeys.all, "tags"] as const,
  media: () => [...adminKeys.all, "media"] as const,
  mediaList: (params: MediaListParams) => [...adminKeys.media(), "list", params] as const,
  projects: () => [...adminKeys.all, "projects"] as const,
  contacts: () => [...adminKeys.all, "contacts"] as const,
  contactList: (params: ContactListParams) => [...adminKeys.contacts(), "list", params] as const,
  unread: () => [...adminKeys.contacts(), "unread"] as const,
};

const query = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const s = search.toString();
  return s ? `?${s}` : "";
};

// ---- Site revalidation (Next.js ISR) ---------------------------------------

export type RevalidateTarget = "home" | "blog" | "projects" | "sitemap";

/** Refreshes the public pages after a change. Failures do not undo the save. */
export async function revalidateSite(targets: RevalidateTarget[], slugs: (string | undefined)[] = []) {
  try {
    await apiFetch("/admin/revalidate", {
      method: "POST",
      body: JSON.stringify({ targets, slugs: slugs.filter(Boolean) }),
    });
  } catch {
    // Non-blocking: the public pages also refresh on their own within a minute.
  }
}

// ---- Posts -------------------------------------------------------------------

export type PostListParams = {
  page: number;
  pageSize: number;
  q?: string;
  status?: "PUBLISHED" | "DRAFT";
  tags?: string;
};

export const usePosts = (params: PostListParams) =>
  useQuery({
    queryKey: adminKeys.postList(params),
    queryFn: () => apiFetch<PostsResponse>(`/admin/posts${query(params)}`),
    placeholderData: keepPreviousData,
  });

export const usePost = (id: number | null) =>
  useQuery({
    queryKey: adminKeys.post(id ?? 0),
    queryFn: () => apiFetch<Post>(`/admin/posts/${id}`),
    enabled: !!id,
    // The editor owns the form once loaded; do not refetch under it.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

export const useRevisions = (id: number | null, enabled: boolean) =>
  useQuery({
    queryKey: adminKeys.revisions(id ?? 0),
    queryFn: () => apiFetch<{ data: RevisionSummary[] }>(`/admin/posts/${id}/revisions`).then((r) => r.data),
    enabled: !!id && enabled,
  });

export const fetchRevision = (postId: number, revisionId: number) =>
  apiFetch<Revision>(`/admin/posts/${postId}/revisions/${revisionId}`);

export const fetchAutosave = (key: string) =>
  apiFetch<{ data: Autosave | null }>(`/admin/posts/autosave/${key}`).then((r) => r.data);

export type BulkPostAction =
  | { action: "publish" | "unpublish" | "delete"; ids: number[] }
  | { action: "addTags" | "removeTags"; ids: number[]; tags: string[] };

export function useBulkPosts() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: BulkPostAction) =>
      apiFetch<{ updated: number; slugs: string[] }>("/admin/posts/bulk", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    onSuccess: (result) => {
      void client.invalidateQueries({ queryKey: adminKeys.posts() });
      void client.invalidateQueries({ queryKey: adminKeys.tags() });
      void revalidateSite(["home", "blog", "sitemap"], result.slugs);
    },
  });
}

// ---- Tags ----------------------------------------------------------------------

export const useTags = () =>
  useQuery({
    queryKey: adminKeys.tags(),
    queryFn: () => apiFetch<{ data: TagCount[] }>("/admin/tags").then((r) => r.data),
  });

export function useTagMutations() {
  const client = useQueryClient();
  const done = (result: { updated: number; slugs: string[] }) => {
    void client.invalidateQueries({ queryKey: adminKeys.tags() });
    void client.invalidateQueries({ queryKey: adminKeys.posts() });
    void revalidateSite(["home", "blog"], result.slugs);
  };
  return {
    merge: useMutation({
      mutationFn: (input: { sources: string[]; target: string }) =>
        apiFetch<{ updated: number; slugs: string[] }>("/admin/tags/merge", {
          method: "POST",
          body: JSON.stringify(input),
        }),
      onSuccess: done,
    }),
    remove: useMutation({
      mutationFn: (tag: string) =>
        apiFetch<{ updated: number; slugs: string[] }>("/admin/tags/delete", {
          method: "POST",
          body: JSON.stringify({ tag }),
        }),
      onSuccess: done,
    }),
  };
}

// ---- Media ---------------------------------------------------------------------

export type MediaListParams = { page: number; pageSize: number; q?: string };

export const useMedia = (params: MediaListParams) =>
  useQuery({
    queryKey: adminKeys.mediaList(params),
    queryFn: () => apiFetch<Paged<MediaItem>>(`/admin/upload${query(params)}`),
    placeholderData: keepPreviousData,
  });

export type UploadResult = { url: string; path: string; mediaId: number; media: MediaItem; originalSize: number };

export async function uploadImage(file: File, fields: { label?: string; alt?: string } = {}) {
  const formData = new FormData();
  formData.append("file", file);
  if (fields.label?.trim()) formData.append("label", fields.label.trim());
  if (fields.alt?.trim()) formData.append("alt", fields.alt.trim());
  return apiFetch<UploadResult>("/admin/upload", { method: "POST", body: formData });
}

export function useUploadImage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ file, label, alt }: { file: File; label?: string; alt?: string }) =>
      uploadImage(file, { label, alt }),
    onSuccess: () => void client.invalidateQueries({ queryKey: adminKeys.media() }),
  });
}

export function useUpdateMedia() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...fields }: { id: number; label?: string | null; alt?: string | null }) =>
      apiFetch<MediaItem>(`/admin/upload/${id}`, { method: "PATCH", body: JSON.stringify(fields) }),
    onSuccess: () => void client.invalidateQueries({ queryKey: adminKeys.media() }),
  });
}

export const fetchMediaUsage = (id: number) => apiFetch<MediaUsage>(`/admin/upload/${id}/usage`);

export function useDeleteMedia() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, force }: { id: number; force?: boolean }) =>
      apiFetch(`/admin/upload/${id}${force ? "?force=1" : ""}`, { method: "DELETE" }),
    onSuccess: () => void client.invalidateQueries({ queryKey: adminKeys.media() }),
  });
}

// ---- Projects ------------------------------------------------------------------

export const useProjects = () =>
  useQuery({
    queryKey: adminKeys.projects(),
    queryFn: () => apiFetch<{ data: ProjectItem[] }>("/admin/projects").then((r) => r.data),
  });

// ---- Contacts ------------------------------------------------------------------

export type ContactListParams = { page: number; pageSize: number; status: "all" | "unread" | "read"; q?: string };

export const useContacts = (params: ContactListParams) =>
  useQuery({
    queryKey: adminKeys.contactList(params),
    queryFn: () =>
      apiFetch<Paged<ContactMessage> & { meta: { unread: number } }>(`/admin/contact${query(params)}`),
    placeholderData: keepPreviousData,
  });

export const useUnreadCount = () =>
  useQuery({
    queryKey: adminKeys.unread(),
    queryFn: () => apiFetch<{ unread: number }>("/admin/contact/unread-count").then((r) => r.unread),
    refetchInterval: 60_000,
  });

export function useContactMutations() {
  const client = useQueryClient();
  const refresh = () => void client.invalidateQueries({ queryKey: adminKeys.contacts() });
  return {
    setRead: useMutation({
      mutationFn: ({ id, read }: { id: number; read: boolean }) =>
        apiFetch(`/admin/contact/${id}`, { method: "PATCH", body: JSON.stringify({ read }) }),
      onSuccess: refresh,
    }),
    bulk: useMutation({
      mutationFn: (input: { ids: number[]; action: "read" | "unread" | "delete" }) =>
        apiFetch<{ updated: number }>("/admin/contact/bulk", { method: "POST", body: JSON.stringify(input) }),
      onSuccess: refresh,
    }),
  };
}
