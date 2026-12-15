"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { EditorInstance } from "novel";
import { ArrowLeft, Eye, History, ImagePlus, PanelRightClose, PanelRightOpen, Trash2, Upload, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast";
import NovelEditor from "@/components/NovelEditor";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ApiError, apiFetch, PREVIEW_DRAFT_STORAGE_KEY } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import { useMediaPicker } from "../MediaPicker";
import { GuardedLink, useUnsavedChanges } from "../unsaved";
import {
  emptyDoc,
  emptyPostForm,
  formatDateTime,
  formatTime,
  formToPayload,
  hasRichContent,
  isScheduled,
  postToForm,
  serializePostForm,
  slugifyTitle,
  toJsonContent,
} from "../post-utils";
import { adminKeys, fetchAutosave, revalidateSite, uploadImage, usePost, useTags } from "../queries";
import type { Autosave, Post, PostForm, PostStatus, Revision } from "../types";
import PostSidebar from "./PostSidebar";
import RevisionHistoryDialog from "./RevisionHistoryDialog";
import { useAutosave } from "./useAutosave";

type AutosaveCheck = { state: "checking" } | { state: "found"; autosave: Autosave } | { state: "done" };

export default function PostEditor({ postId }: { postId: number | null }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const openMediaPicker = useMediaPicker();
  const postQuery = usePost(postId);
  const tags = useTags();

  const [form, setFormState] = useState<PostForm>(emptyPostForm);
  const formRef = useRef(form);
  formRef.current = form;
  const setForm = useCallback((update: (prev: PostForm) => PostForm) => setFormState(update), []);

  const [saved, setSaved] = useState<Post | null>(null);
  const [snapshot, setSnapshot] = useState(() => serializePostForm(emptyPostForm));
  const [editorKey, setEditorKey] = useState(0);
  const [initialized, setInitialized] = useState(false);
  const [autosaveCheck, setAutosaveCheck] = useState<AutosaveCheck>({ state: "checking" });
  const [saving, setSaving] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [wordCount, setWordCount] = useState({ words: 0, chars: 0 });
  const [showSidebar, setShowSidebar] = useState(true);
  const [coverDragActive, setCoverDragActive] = useState(false);
  const [conflictStatus, setConflictStatus] = useState<PostStatus | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const editorRef = useRef<EditorInstance | null>(null);
  const titleRef = useRef<HTMLTextAreaElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const autosaveKey = postId ? String(postId) : "new";
  const dirty = initialized && serializePostForm(form) !== snapshot;
  const autosave = useAutosave({
    key: autosaveKey,
    form,
    dirty,
    enabled: initialized && autosaveCheck.state === "done",
    baseUpdatedAt: saved?.updatedAt ?? null,
  });
  const clearAutosave = autosave.clear;

  useUnsavedChanges(dirty, () => void clearAutosave());

  // Load the post (or start empty), then look for unsaved edits on the server.
  useEffect(() => {
    if (initialized) return;
    if (postId && !postQuery.data) return;
    const post = postQuery.data ?? null;
    const base = post ? postToForm(post) : emptyPostForm;
    setSaved(post);
    setFormState(base);
    setSnapshot(serializePostForm(base));
    setSlugEdited(!!post);
    setEditorKey((k) => k + 1);
    setInitialized(true);

    fetchAutosave(autosaveKey)
      .then((found) => {
        if (found && serializePostForm({ ...emptyPostForm, ...found.data }) !== serializePostForm(base)) {
          setAutosaveCheck({ state: "found", autosave: found });
        } else {
          if (found) void clearAutosave();
          setAutosaveCheck({ state: "done" });
        }
      })
      .catch(() => setAutosaveCheck({ state: "done" }));
  }, [initialized, postId, postQuery.data, autosaveKey, clearAutosave]);

  useEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [form.title]);

  const loadIntoEditor = (next: PostForm) => {
    setFormState(next);
    setEditorKey((k) => k + 1);
  };

  const restoreAutosave = (found: Autosave) => {
    loadIntoEditor({ ...emptyPostForm, ...found.data });
    setSlugEdited(true);
    setAutosaveCheck({ state: "done" });
    toast({ title: "Unsaved changes restored", description: "Save to keep them." });
  };

  const discardAutosave = () => {
    void clearAutosave();
    setAutosaveCheck({ state: "done" });
  };

  const restoreRevision = (revision: Revision) => {
    loadIntoEditor(postToForm({ ...revision.data, id: saved?.id }));
    setSlugEdited(true);
    toast({ title: `Version from ${formatDateTime(revision.createdAt)} loaded`, description: "Save to keep it." });
  };

  const save = async (status: PostStatus, force = false) => {
    if (saving) return;
    if (!form.title.trim()) {
      toast({ title: "Title is required", variant: "destructive" });
      return;
    }
    if (!hasRichContent(toJsonContent(form.body))) {
      toast({ title: "Content is required", description: "Write something in the editor first.", variant: "destructive" });
      return;
    }

    const formAtSave = serializePostForm(form);
    const payload = formToPayload(form, status);
    setSaving(true);
    try {
      if (saved) {
        const updated = await apiFetch<Post & { previousSlug?: string }>(`/admin/posts/${saved.id}`, {
          method: "PUT",
          body: JSON.stringify({ ...payload, baseUpdatedAt: force ? undefined : saved.updatedAt }),
        });
        const next = postToForm(updated);
        setSaved(updated);
        queryClient.setQueryData(adminKeys.post(updated.id), updated);
        setSnapshot(serializePostForm(next));
        // Keep anything typed while the request was in flight.
        if (serializePostForm(formRef.current) === formAtSave) setFormState(next);
        autosave.markSaved();
        setLastSavedAt(formatTime(new Date()));
        toast({ title: status === "PUBLISHED" ? (isScheduled(updated) ? "Scheduled" : "Post updated") : "Draft saved" });
        void revalidateSite(["home", "blog", "sitemap"], [updated.slug, updated.previousSlug]);
      } else {
        const created = await apiFetch<Post>("/admin/posts", { method: "POST", body: JSON.stringify(payload) });
        queryClient.setQueryData(adminKeys.post(created.id), created);
        setSnapshot(formAtSave);
        autosave.markSaved();
        toast({ title: status === "PUBLISHED" ? (isScheduled(created) ? "Scheduled" : "Post published") : "Draft created" });
        void revalidateSite(["home", "blog", "sitemap"], [created.slug]);
        router.replace(`/admin/posts/${created.id}`);
      }
      void queryClient.invalidateQueries({ queryKey: adminKeys.posts(), refetchType: "active" });
      void queryClient.invalidateQueries({ queryKey: adminKeys.tags() });
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status === 409) {
        setConflictStatus(status);
      } else {
        toast({ title: "Save failed", description: getErrorMessage(err), variant: "destructive" });
      }
    } finally {
      setSaving(false);
    }
  };

  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void saveRef.current(formRef.current.status);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleCoverUpload = async (file: File) => {
    try {
      const res = await uploadImage(file, { label: form.title || file.name });
      setForm((prev) => ({ ...prev, heroImageUrl: res.url, heroImagePath: res.path }));
      void queryClient.invalidateQueries({ queryKey: adminKeys.media() });
      toast({ title: "Cover image uploaded" });
    } catch (err: unknown) {
      toast({ title: "Upload failed", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  const pickCover = () =>
    openMediaPicker((item) => setForm((prev) => ({ ...prev, heroImageUrl: item.url, heroImagePath: item.path || "" })));

  const openPreview = () => {
    localStorage.setItem(
      PREVIEW_DRAFT_STORAGE_KEY,
      JSON.stringify({
        id: saved?.id ?? null,
        title: form.title.trim() || "Untitled draft",
        slug: form.slug.trim() || slugifyTitle(form.title) || "draft-preview",
        excerpt: form.excerpt.trim(),
        body: JSON.stringify(toJsonContent(form.body)),
        tags: form.tags,
        heroImageUrl: form.heroImageUrl || "",
        featured: form.featured,
        status: form.status,
      }),
    );
    window.open("/admin/preview/draft", "_blank", "noopener,noreferrer");
  };

  const deletePost = async () => {
    if (!saved) return;
    try {
      await apiFetch(`/admin/posts/${saved.id}`, { method: "DELETE" });
      setSnapshot(serializePostForm(form));
      void revalidateSite(["home", "blog", "sitemap"], [saved.slug]);
      queryClient.removeQueries({ queryKey: adminKeys.post(saved.id) });
      void queryClient.invalidateQueries({ queryKey: adminKeys.posts() });
      toast({ title: "Post deleted" });
      router.push("/admin/posts");
    } catch (err: unknown) {
      toast({ title: "Delete failed", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  const tagSuggestions = useMemo(() => (tags.data ?? []).map((t) => t.tag), [tags.data]);
  const handleWordCount = useCallback(
    (counts: { words: number; chars: number }) =>
      setWordCount((prev) => (prev.words === counts.words && prev.chars === counts.chars ? prev : counts)),
    [],
  );

  if (postId && postQuery.isError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
        <p>Could not load this post: {getErrorMessage(postQuery.error)}</p>
        <GuardedLink href="/admin/posts" className="underline">
          Back to posts
        </GuardedLink>
      </div>
    );
  }
  if (!initialized) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">Loading post…</div>;
  }

  const scheduled = isScheduled({ status: form.status, publishedAt: form.publishedAt });
  const statusText = saving
    ? "Saving…"
    : dirty
      ? autosave.state.status === "saved"
        ? `Unsaved · autosaved at ${formatTime(autosave.state.at)}`
        : autosave.state.status === "saving"
          ? "Unsaved · autosaving…"
          : autosave.state.status === "error"
            ? "Unsaved · autosave failed"
            : "Unsaved changes"
      : lastSavedAt
        ? `Saved at ${lastSavedAt}`
        : "Up to date";
  const primaryLabel = scheduled ? "Schedule" : saved?.status === "PUBLISHED" && form.status === "PUBLISHED" ? "Update" : "Publish";

  return (
    <div className="min-h-screen bg-gradient-subtle text-foreground admin-shell">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save(form.status);
        }}
        className="min-h-screen"
      >
        <div className="sticky top-0 z-40 border-b border-border/60 bg-background/95 backdrop-blur px-4 sm:px-6 py-3">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <Button type="button" variant="ghost" size="sm" className="gap-1.5" asChild>
                <GuardedLink href="/admin/posts">
                  <ArrowLeft className="h-4 w-4" />
                  Posts
                </GuardedLink>
              </Button>
              <span className="h-4 w-px bg-border hidden sm:inline-block" />
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                {saved && isScheduled(saved) ? (
                  <Badge variant="outline" className="border-sky-500/50 text-sky-700 dark:text-sky-300">
                    Scheduled
                  </Badge>
                ) : (
                  <Badge variant={saved?.status === "PUBLISHED" ? "default" : "secondary"}>
                    {saved ? (saved.status === "PUBLISHED" ? "Published" : "Draft") : "New"}
                  </Badge>
                )}
                <span aria-live="polite">{statusText}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {saved && (
                <Button type="button" variant="ghost" size="sm" className="gap-1.5" onClick={() => setHistoryOpen(true)}>
                  <History className="h-3.5 w-3.5" />
                  History
                </Button>
              )}
              {form.status === "DRAFT" && (
                <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => void save("DRAFT")}>
                  Save draft
                </Button>
              )}
              <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={openPreview}>
                <Eye className="h-3.5 w-3.5" />
                Preview
              </Button>
              <Button type="button" size="sm" disabled={saving} onClick={() => void save("PUBLISHED")}>
                {saving ? "Saving…" : primaryLabel}
              </Button>
              <ThemeToggle />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                aria-label={showSidebar ? "Hide settings" : "Show settings"}
                onClick={() => setShowSidebar((v) => !v)}
              >
                {showSidebar ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </div>

        {autosaveCheck.state === "found" && (
          <div className="border-b border-amber-500/40 bg-amber-500/10 px-4 sm:px-6 py-3">
            <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3 text-sm">
              <p className="text-amber-800 dark:text-amber-200">
                Unsaved changes from {formatDateTime(autosaveCheck.autosave.updatedAt)} were found
                {saved &&
                autosaveCheck.autosave.baseUpdatedAt &&
                new Date(autosaveCheck.autosave.baseUpdatedAt).getTime() !== new Date(saved.updatedAt).getTime()
                  ? ". The post was saved again after them, so restoring replaces the newer version in the editor."
                  : "."}
              </p>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={discardAutosave}>
                  Discard
                </Button>
                <Button type="button" size="sm" onClick={() => restoreAutosave(autosaveCheck.autosave)}>
                  Restore
                </Button>
              </div>
            </div>
          </div>
        )}

        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className={showSidebar ? "grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px] items-start" : "block"}>
            <Card className="relative border-border bg-card admin-surface">
              <div className="flex items-center justify-end gap-2 px-6 pt-4 text-xs">
                <span className="rounded-lg bg-muted px-2.5 py-1 text-muted-foreground">
                  {wordCount.words} {wordCount.words === 1 ? "word" : "words"}
                </span>
              </div>
              <CardContent className="px-8 sm:px-14 pb-12 pt-4">
                <div className="mx-auto w-full max-w-[700px] space-y-6">
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
                    className="sr-only"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void handleCoverUpload(file);
                      e.target.value = "";
                    }}
                  />

                  {form.heroImageUrl ? (
                    <div className="relative group rounded-2xl overflow-hidden border border-border/70 bg-muted/30">
                      <img src={form.heroImageUrl} alt="" className="w-full aspect-video max-h-80 object-cover" />
                      <div className="absolute top-3 right-3 flex items-center gap-1.5 opacity-95">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          className="h-8 text-xs shadow-sm"
                          onClick={() => coverInputRef.current?.click()}
                        >
                          <Upload className="h-3.5 w-3.5 mr-1" />
                          Change
                        </Button>
                        <Button type="button" size="sm" variant="secondary" className="h-8 text-xs shadow-sm" onClick={pickCover}>
                          Library
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="destructive"
                          className="h-8 px-2 shadow-sm"
                          aria-label="Remove cover image"
                          onClick={() => setForm((prev) => ({ ...prev, heroImageUrl: "", heroImagePath: "" }))}
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onDragOver={(e) => {
                        e.preventDefault();
                        setCoverDragActive(true);
                      }}
                      onDragLeave={() => setCoverDragActive(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setCoverDragActive(false);
                        const file = e.dataTransfer.files?.[0];
                        if (file && file.type.startsWith("image/")) void handleCoverUpload(file);
                      }}
                      className={`rounded-2xl border-2 border-dashed px-6 py-7 text-center transition-colors ${
                        coverDragActive ? "border-primary bg-primary/5" : "border-border/70 bg-background/40 hover:border-primary/40"
                      }`}
                    >
                      <div className="flex flex-col items-center gap-2">
                        <ImagePlus className="h-6 w-6 text-muted-foreground" />
                        <p className="text-sm font-medium text-foreground">Add a cover image (drag & drop or upload)</p>
                        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                          <Button type="button" size="sm" variant="outline" onClick={() => coverInputRef.current?.click()}>
                            Upload
                          </Button>
                          <Button type="button" size="sm" variant="ghost" onClick={pickCover}>
                            Choose from media library
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}

                  <textarea
                    ref={titleRef}
                    rows={1}
                    value={form.title}
                    placeholder="Post title…"
                    aria-label="Post title"
                    onChange={(e) => {
                      const title = e.target.value;
                      setForm((prev) => ({ ...prev, title, slug: !saved && !slugEdited ? slugifyTitle(title) : prev.slug }));
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        editorRef.current?.commands.focus("start");
                      }
                    }}
                    className="w-full resize-none overflow-hidden border-0 bg-transparent p-0 font-display text-3xl sm:text-4xl font-bold leading-tight tracking-tight text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-0"
                  />

                  <NovelEditor
                    key={`novel-${postId ?? "new"}-${editorKey}`}
                    initialContent={form.body || emptyDoc}
                    onChange={(json) => setForm((prev) => ({ ...prev, body: json }))}
                    onEditorReady={(ed) => {
                      editorRef.current = ed;
                    }}
                    onWordCountChange={handleWordCount}
                    onImageUpload={async (file) => {
                      const res = await uploadImage(file, { label: file.name });
                      void queryClient.invalidateQueries({ queryKey: adminKeys.media() });
                      return res.url;
                    }}
                    onOpenMediaLibrary={(onSelect) => openMediaPicker((item) => onSelect(item.url, item.alt || item.label || ""))}
                  />
                </div>
              </CardContent>
            </Card>

            {showSidebar && (
              <div className="space-y-4">
                <PostSidebar
                  form={form}
                  setForm={setForm}
                  savedSlug={saved?.slug ?? null}
                  wasPublic={!!saved && (saved.status === "PUBLISHED" || !!saved.publishedAt)}
                  previousSlugs={saved?.previousSlugs ?? []}
                  onSlugEdited={() => setSlugEdited(true)}
                  tagSuggestions={tagSuggestions}
                  onPickOgImage={() => openMediaPicker((item) => setForm((prev) => ({ ...prev, ogImageUrl: item.url })))}
                />
                {saved && (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="w-full gap-1.5"
                    onClick={() => setDeleteOpen(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete post
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </form>

      {saved && (
        <RevisionHistoryDialog postId={saved.id} open={historyOpen} onOpenChange={setHistoryOpen} onRestore={restoreRevision} />
      )}

      <Dialog open={!!conflictStatus} onOpenChange={(open) => !open && setConflictStatus(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>This post changed somewhere else</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            It was saved in another tab or on another device after you opened it. Overwriting replaces that version with
            yours (it stays in the version history). To compare first, keep editing: your changes are autosaved, and
            reloading the page offers to restore them.
          </p>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setConflictStatus(null)}>
              Keep editing
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                const status = conflictStatus;
                setConflictStatus(null);
                if (status) void save(status, true);
              }}
            >
              Overwrite with my version
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this post?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            &ldquo;{form.title || saved?.title}&rdquo; and its version history will be removed. This cannot be undone.
          </p>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={() => void deletePost()}>
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
