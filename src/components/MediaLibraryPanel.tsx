"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Check, Copy, ImagePlus, Pencil, Search, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { getErrorMessage } from "@/lib/errors";
import {
  fetchMediaUsage,
  useDeleteMedia,
  useMedia,
  useUpdateMedia,
  useUploadImage,
} from "@/components/admin/queries";
import { formatBytes } from "@/components/admin/post-utils";
import type { MediaItem, MediaUsage } from "@/components/admin/types";

export type { MediaItem } from "@/components/admin/types";

const ACCEPT = "image/jpeg,image/png,image/gif,image/webp,image/avif";

type MediaLibraryPanelProps = {
  /** Called with the chosen image; shows a select button on every card. */
  onSelect?: (item: MediaItem) => void;
  selectLabel?: string;
  /** Smaller grid for use inside a dialog. */
  compact?: boolean;
};

function useDebounced<T>(value: T, ms: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return debounced;
}

export default function MediaLibraryPanel({ onSelect, selectLabel = "Use image", compact = false }: MediaLibraryPanelProps) {
  const { toast } = useToast();
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim(), 300);
  const [page, setPage] = useState(1);
  const pageSize = compact ? 12 : 24;
  const [uploadLabel, setUploadLabel] = useState("");
  const [uploadAlt, setUploadAlt] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [editing, setEditing] = useState<MediaItem | null>(null);
  const [deleting, setDeleting] = useState<{ item: MediaItem; usage: MediaUsage | null } | null>(null);

  useEffect(() => setPage(1), [q]);

  const { data, isLoading, isFetching, refetch } = useMedia({ page, pageSize, q: q || undefined });
  const items = data?.data ?? [];
  const total = data?.meta.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const upload = useUploadImage();
  const deleteMedia = useDeleteMedia();

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    for (const file of Array.from(files)) {
      try {
        const res = await upload.mutateAsync({ file, label: uploadLabel, alt: uploadAlt });
        const saved = res.originalSize > res.media.size! ? ` · ${formatBytes(res.originalSize)} → ${formatBytes(res.media.size)}` : "";
        toast({ title: `Uploaded ${res.media.label ?? file.name}`, description: `Optimized for the web${saved}` });
      } catch (err: unknown) {
        toast({ title: `Upload failed: ${file.name}`, description: getErrorMessage(err), variant: "destructive" });
      }
    }
    setUploadLabel("");
    setUploadAlt("");
    setPage(1);
  };

  const handleCopy = async (item: MediaItem) => {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1500);
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  const requestDelete = async (item: MediaItem) => {
    setDeleting({ item, usage: null });
    try {
      const usage = await fetchMediaUsage(item.id);
      setDeleting((prev) => (prev?.item.id === item.id ? { item, usage } : prev));
    } catch (err: unknown) {
      setDeleting(null);
      toast({ title: "Could not check where the image is used", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  const confirmDelete = async () => {
    if (!deleting?.usage) return;
    const inUse = deleting.usage.posts.length > 0 || deleting.usage.site.length > 0;
    try {
      await deleteMedia.mutateAsync({ id: deleting.item.id, force: inUse });
      toast({ title: "Image deleted" });
      setDeleting(null);
    } catch (err: unknown) {
      toast({ title: "Delete failed", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  const usage = deleting?.usage;
  const inUse = !!usage && (usage.posts.length > 0 || usage.site.length > 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 lg:grid-cols-[1fr_auto] items-end">
        <div className="grid gap-2 sm:grid-cols-3">
          <div className="relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              className="pl-9"
              placeholder="Search name, alt text or URL…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search media"
            />
          </div>
          <Input
            placeholder="Name for next upload (optional)"
            value={uploadLabel}
            onChange={(e) => setUploadLabel(e.target.value)}
          />
          <Input
            placeholder="Alt text for next upload"
            value={uploadAlt}
            onChange={(e) => setUploadAlt(e.target.value)}
          />
        </div>
        <label className="inline-flex">
          <input
            type="file"
            accept={ACCEPT}
            multiple
            className="sr-only"
            disabled={upload.isPending}
            onChange={(e) => {
              void handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <Button type="button" size="sm" asChild disabled={upload.isPending}>
            <span className="cursor-pointer inline-flex items-center gap-1.5">
              <ImagePlus className="w-4 h-4" />
              {upload.isPending ? "Uploading…" : "Upload images"}
            </span>
          </Button>
        </label>
      </div>
      <p className="text-xs text-muted-foreground">
        JPEG, PNG, GIF, WebP or AVIF up to 8 MB. Images are resized to at most 2400 px, converted to WebP and
        stripped of camera metadata (GIFs are kept as they are).
      </p>

      {isLoading ? (
        <p className="text-sm text-muted-foreground py-6 text-center">Loading media library…</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-muted-foreground py-6 text-center">
          {q ? "No images match your search." : "No images uploaded yet."}
        </p>
      ) : (
        <div className={compact ? "grid gap-3 sm:grid-cols-2 md:grid-cols-3" : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"}>
          {items.map((item) => (
            <div key={item.id} className="rounded-xl border border-border/70 bg-background/60 overflow-hidden flex flex-col">
              <div className="aspect-video bg-muted/40 overflow-hidden">
                <img
                  src={item.url}
                  alt={item.alt || item.label || ""}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              </div>
              <div className="p-3 flex-1 flex flex-col gap-2">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-sm font-medium truncate">{item.label || "Untitled image"}</p>
                  {item.alt ? (
                    <p className="text-xs text-muted-foreground line-clamp-2">{item.alt}</p>
                  ) : (
                    <Badge variant="outline" className="text-[10px] border-amber-500/50 text-amber-700 dark:text-amber-300">
                      No alt text
                    </Badge>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    {[
                      item.width && item.height ? `${item.width}×${item.height}` : null,
                      formatBytes(item.size),
                      new Date(item.createdAt).toLocaleDateString("en-GB"),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="mt-auto pt-2 flex flex-wrap items-center gap-1.5">
                  {onSelect && (
                    <Button type="button" size="sm" className="flex-1" onClick={() => onSelect(item)}>
                      {selectLabel}
                    </Button>
                  )}
                  <Button type="button" size="sm" variant="outline" onClick={() => void handleCopy(item)} aria-label="Copy URL">
                    {copiedId === item.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setEditing(item)} aria-label="Edit name and alt text">
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    aria-label="Delete image"
                    onClick={() => void requestDelete(item)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          {total} image{total === 1 ? "" : "s"} · page {page} of {totalPages}
          {isFetching && !isLoading ? " · refreshing…" : ""}
        </span>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
            Refresh
          </Button>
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

      <EditMediaDialog item={editing} onClose={() => setEditing(null)} />

      <Dialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete image?</DialogTitle>
          </DialogHeader>
          {!usage ? (
            <p className="text-sm text-muted-foreground">Checking where this image is used…</p>
          ) : inUse ? (
            <div className="space-y-3 text-sm">
              <p className="flex items-start gap-2 text-amber-700 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                This image is still in use. Deleting it leaves broken images in these places:
              </p>
              <ul className="list-disc pl-6 space-y-1">
                {usage.posts.map((post) => (
                  <li key={post.id}>
                    <a className="underline" href={`/admin/posts/${post.id}`} target="_blank" rel="noreferrer">
                      {post.title}
                    </a>{" "}
                    <span className="text-muted-foreground">({post.status === "PUBLISHED" ? "published" : "draft"})</span>
                  </li>
                ))}
                {usage.site.map((key) => (
                  <li key={key}>Site content: {key === "landing" ? "Landing studio" : key}</li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              &ldquo;{deleting?.item.label || "This image"}&rdquo; is not used anywhere. It will be removed from storage
              and cannot be recovered.
            </p>
          )}
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button variant="destructive" disabled={!usage || deleteMedia.isPending} onClick={() => void confirmDelete()}>
              {inUse ? "Delete anyway" : "Delete"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EditMediaDialog({ item, onClose }: { item: MediaItem | null; onClose: () => void }) {
  const { toast } = useToast();
  const update = useUpdateMedia();
  const [label, setLabel] = useState("");
  const [alt, setAlt] = useState("");

  useEffect(() => {
    setLabel(item?.label ?? "");
    setAlt(item?.alt ?? "");
  }, [item]);

  const save = async () => {
    if (!item) return;
    try {
      await update.mutateAsync({ id: item.id, label: label.trim() || null, alt: alt.trim() || null });
      toast({ title: "Image details saved" });
      onClose();
    } catch (err: unknown) {
      toast({ title: "Save failed", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  return (
    <Dialog open={!!item} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Image details</DialogTitle>
        </DialogHeader>
        {item && <img src={item.url} alt="" className="w-full max-h-56 object-contain rounded-lg bg-muted/40" />}
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="media-label">Name</Label>
            <Input id="media-label" value={label} onChange={(e) => setLabel(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="media-alt">Alt text</Label>
            <Textarea
              id="media-alt"
              rows={3}
              value={alt}
              onChange={(e) => setAlt(e.target.value)}
              placeholder="Describe the image for screen readers and search engines"
            />
            <p className="text-[11px] text-muted-foreground">
              Used when you insert this image into a post. Images already in posts keep the alt text they had.
            </p>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={update.isPending}>
            Save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
