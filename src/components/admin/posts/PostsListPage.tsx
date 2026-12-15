"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PenSquare, Tag, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import { getErrorMessage } from "@/lib/errors";
import { isScheduled, formatDateTime } from "../post-utils";
import { useBulkPosts, usePosts, useTags, type BulkPostAction, type PostListParams } from "../queries";
import type { PostSummary } from "../types";

type StatusFilter = "ALL" | "PUBLISHED" | "DRAFT";

function StatusBadges({ post }: { post: PostSummary }) {
  return (
    <>
      {isScheduled(post) ? (
        <Badge variant="outline" className="border-sky-500/50 text-sky-700 dark:text-sky-300">
          Scheduled · {formatDateTime(post.publishedAt!)}
        </Badge>
      ) : (
        <Badge variant={post.status === "PUBLISHED" ? "default" : "secondary"}>
          {post.status === "PUBLISHED" ? "Published" : "Draft"}
        </Badge>
      )}
      {post.featured && <Badge variant="outline">Featured</Badge>}
    </>
  );
}

export default function PostsListPage() {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [tag, setTag] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [tagDialog, setTagDialog] = useState<null | "addTags" | "removeTags">(null);
  const [tagInput, setTagInput] = useState("");
  const [pendingDelete, setPendingDelete] = useState<PostSummary[] | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const params: PostListParams = {
    page,
    pageSize,
    q: q || undefined,
    status: status === "ALL" ? undefined : status,
    tags: tag || undefined,
  };
  useEffect(() => setPage(1), [q, status, tag, pageSize]);
  // Selection is per page of results.
  useEffect(() => setSelected(new Set()), [q, status, tag, pageSize, page]);

  const { data, isLoading, isFetching } = usePosts(params);
  const tags = useTags();
  const bulk = useBulkPosts();

  const posts = data?.data ?? [];
  const meta = data?.meta;
  const totalPages = Math.max(1, Math.ceil((meta?.total ?? 0) / pageSize));
  const allOnPage = posts.length > 0 && posts.every((p) => selected.has(p.id));
  const selectedPosts = posts.filter((p) => selected.has(p.id));

  const toggle = (id: number, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const run = async (input: BulkPostAction, label: string) => {
    try {
      const result = await bulk.mutateAsync(input);
      toast({ title: `${label}: ${result.updated} post${result.updated === 1 ? "" : "s"}` });
      setSelected(new Set());
    } catch (err: unknown) {
      toast({ title: `${label} failed`, description: getErrorMessage(err), variant: "destructive" });
    }
  };

  const applyTagDialog = async () => {
    const list = tagInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    if (!tagDialog || !list.length) return;
    await run(
      { action: tagDialog, ids: [...selected], tags: list },
      tagDialog === "addTags" ? "Tags added" : "Tags removed",
    );
    setTagDialog(null);
    setTagInput("");
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <StatCard label="All posts" value={(meta?.published ?? 0) + (meta?.drafts ?? 0)} onClick={() => setStatus("ALL")} />
        <StatCard
          label="Published"
          value={meta?.published ?? 0}
          className="text-emerald-600 dark:text-emerald-400"
          onClick={() => setStatus("PUBLISHED")}
        />
        <StatCard
          label="Drafts"
          value={meta?.drafts ?? 0}
          className="text-amber-600 dark:text-amber-400"
          onClick={() => setStatus("DRAFT")}
        />
        <Link
          href="/admin/posts/new"
          className="text-left rounded-2xl border border-primary/30 bg-primary/10 p-4 shadow-sm hover:bg-primary/15 transition-colors"
        >
          <p className="text-xs font-medium text-primary">Quick action</p>
          <p className="mt-1 font-display text-base font-semibold text-foreground flex items-center gap-1.5">
            <PenSquare className="h-4 w-4 text-primary" />
            Write new post
          </p>
        </Link>
      </div>

      <Card className="border-border bg-card admin-surface">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <CardTitle className="font-display text-xl">All posts</CardTitle>
            <p className="text-sm text-muted-foreground">Select posts to publish, unpublish, tag or delete them together.</p>
          </div>
          <Button size="sm" className="gap-1.5 shrink-0" asChild>
            <Link href="/admin/posts/new">
              <PenSquare className="h-3.5 w-3.5" />
              New post
            </Link>
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-4 gap-3">
            <Input placeholder="Search title or content…" value={search} onChange={(e) => setSearch(e.target.value)} />
            <Select value={status} onValueChange={(v: StatusFilter) => setStatus(v)}>
              <SelectTrigger aria-label="Status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All statuses</SelectItem>
                <SelectItem value="PUBLISHED">Published & scheduled</SelectItem>
                <SelectItem value="DRAFT">Draft</SelectItem>
              </SelectContent>
            </Select>
            <Select value={tag || "__all"} onValueChange={(v) => setTag(v === "__all" ? "" : v)}>
              <SelectTrigger aria-label="Tag">
                <SelectValue placeholder="Filter by tag" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all">All tags</SelectItem>
                {(tags.data ?? []).map((t) => (
                  <SelectItem key={t.tag} value={t.tag}>
                    {t.tag} ({t.count})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={String(pageSize)} onValueChange={(v) => setPageSize(Number(v))}>
              <SelectTrigger aria-label="Posts per page">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[10, 20, 50].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n} / page
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-muted/30 px-3 py-2">
            <Checkbox
              checked={allOnPage}
              onCheckedChange={(on) => setSelected(on ? new Set(posts.map((p) => p.id)) : new Set())}
              aria-label="Select all posts on this page"
              disabled={!posts.length}
            />
            <span className="text-sm text-muted-foreground mr-auto">
              {selected.size ? `${selected.size} selected` : "Select all on this page"}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={!selected.size || bulk.isPending}
              onClick={() => void run({ action: "publish", ids: [...selected] }, "Published")}
            >
              Publish
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!selected.size || bulk.isPending}
              onClick={() => void run({ action: "unpublish", ids: [...selected] }, "Moved to draft")}
            >
              Unpublish
            </Button>
            <Button size="sm" variant="outline" className="gap-1" disabled={!selected.size} onClick={() => setTagDialog("addTags")}>
              <Tag className="h-3.5 w-3.5" />
              Add tag
            </Button>
            <Button size="sm" variant="outline" disabled={!selected.size} onClick={() => setTagDialog("removeTags")}>
              Remove tag
            </Button>
            <Button
              size="sm"
              variant="destructive"
              className="gap-1"
              disabled={!selected.size}
              onClick={() => setPendingDelete(selectedPosts)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </div>

          {isLoading ? (
            <p className="text-muted-foreground">Loading…</p>
          ) : posts.length === 0 ? (
            <p className="text-muted-foreground">{q || tag || status !== "ALL" ? "No posts match these filters." : "No posts yet."}</p>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => (
                <div
                  key={post.id}
                  className={`rounded-xl border bg-background/60 p-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between transition-colors ${
                    selected.has(post.id) ? "border-primary/50 bg-primary/5" : "border-border/70 hover:border-primary/30"
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <Checkbox
                      className="mt-1"
                      checked={selected.has(post.id)}
                      onCheckedChange={(on) => toggle(post.id, on === true)}
                      aria-label={`Select ${post.title}`}
                    />
                    <div className="hidden sm:block w-24 aspect-video rounded-lg border border-border/50 bg-muted/40 overflow-hidden shrink-0">
                      {post.heroImageUrl ? (
                        <img src={post.heroImageUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs font-display font-bold text-muted-foreground/60">
                          NH
                        </div>
                      )}
                    </div>
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link href={`/admin/posts/${post.id}`} className="font-semibold text-base sm:text-lg leading-snug hover:underline">
                          {post.title}
                        </Link>
                        <StatusBadges post={post} />
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        /blog/{post.slug} · Updated {formatDateTime(post.updatedAt)}
                      </p>
                      {post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {post.tags.map((t) => (
                            <button key={t} type="button" onClick={() => setTag(t)}>
                              <Badge variant="outline" className="text-[11px] hover:border-primary/50">
                                {t}
                              </Badge>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    <Button
                      type="button"
                      variant={post.status === "PUBLISHED" ? "outline" : "default"}
                      size="sm"
                      disabled={bulk.isPending}
                      onClick={() =>
                        void run(
                          { action: post.status === "PUBLISHED" ? "unpublish" : "publish", ids: [post.id] },
                          post.status === "PUBLISHED" ? "Moved to draft" : "Published",
                        )
                      }
                    >
                      {post.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                    </Button>
                    <Button variant="secondary" size="sm" asChild>
                      <Link href={`/admin/preview/${post.id}`} target="_blank" rel="noreferrer">
                        Preview
                      </Link>
                    </Button>
                    {post.status === "PUBLISHED" && !isScheduled(post) && (
                      <Button variant="outline" size="sm" asChild>
                        <Link href={`/blog/${post.slug}`} target="_blank" rel="noreferrer">
                          View
                        </Link>
                      </Button>
                    )}
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/admin/posts/${post.id}`}>Edit</Link>
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => setPendingDelete([post])}>
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>
              Page {page} / {totalPages} ({meta?.total ?? 0} matching){isFetching && !isLoading ? " · refreshing…" : ""}
            </span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Prev
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!tagDialog} onOpenChange={(open) => !open && setTagDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {tagDialog === "addTags" ? "Add tags to" : "Remove tags from"} {selected.size} post{selected.size === 1 ? "" : "s"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="bulk-tags">Tags (comma separated)</Label>
            <Input
              id="bulk-tags"
              list="bulk-tag-options"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void applyTagDialog()}
              autoFocus
            />
            <datalist id="bulk-tag-options">
              {(tags.data ?? []).map((t) => (
                <option key={t.tag} value={t.tag} />
              ))}
            </datalist>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setTagDialog(null)}>
              Cancel
            </Button>
            <Button onClick={() => void applyTagDialog()} disabled={!tagInput.trim() || bulk.isPending}>
              {tagDialog === "addTags" ? "Add" : "Remove"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Delete {pendingDelete?.length === 1 ? "post" : `${pendingDelete?.length} posts`}?
            </DialogTitle>
          </DialogHeader>
          <div className="text-sm text-muted-foreground space-y-2">
            <p>This removes the posts and their version history. It cannot be undone.</p>
            <ul className="list-disc pl-5 max-h-40 overflow-auto">
              {pendingDelete?.map((p) => (
                <li key={p.id}>{p.title}</li>
              ))}
            </ul>
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={bulk.isPending}
              onClick={async () => {
                if (!pendingDelete) return;
                await run({ action: "delete", ids: pendingDelete.map((p) => p.id) }, "Deleted");
                setPendingDelete(null);
              }}
            >
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatCard({
  label,
  value,
  className = "text-foreground",
  onClick,
}: {
  label: string;
  value: number;
  className?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left rounded-2xl border border-border/70 bg-card/85 p-4 shadow-sm hover:border-primary/40 transition-colors"
    >
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className={`mt-1 font-display text-2xl font-bold ${className}`}>{value}</p>
    </button>
  );
}
