"use client";

import { useMemo, useState } from "react";
import { Check, Copy, ImagePlus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { apiFetch } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";

export interface MediaItem {
  id: number;
  url: string;
  path?: string | null;
  label?: string | null;
  createdAt: string;
}

type MediaLibraryPanelProps = {
  items: MediaItem[];
  loading: boolean;
  onRefresh: () => void;
  onUploaded?: (item: { url: string; path?: string }) => void;
  onDeleteRequest: (item: MediaItem) => void;
  onSelect?: (item: MediaItem) => void;
  selectLabel?: string;
  compact?: boolean;
};

export default function MediaLibraryPanel({
  items,
  loading,
  onRefresh,
  onUploaded,
  onDeleteRequest,
  onSelect,
  selectLabel = "Use image",
  compact = false,
}: MediaLibraryPanelProps) {
  const { toast } = useToast();
  const [query, setQuery] = useState("");
  const [label, setLabel] = useState("");
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        (item.label || "").toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q),
    );
  }, [items, query]);

  const handleUpload = async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    if (label.trim()) formData.append("label", label.trim());

    setUploading(true);
    try {
      const res = await apiFetch<{ url: string; path?: string }>("/admin/upload", {
        method: "POST",
        body: formData,
      });
      setLabel("");
      toast({ title: "Image uploaded" });
      onUploaded?.(res);
      onRefresh();
    } catch (err: unknown) {
      toast({
        title: "Upload failed",
        description: getErrorMessage(err),
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleCopy = async (item: MediaItem) => {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      toast({ title: "Copied URL" });
      setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1500);
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-[1fr_auto] items-end">
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              className="pl-9"
              placeholder="Search by label or URL..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Input
            placeholder="Label for new upload (optional)"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex">
            <input
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
              className="sr-only"
              disabled={uploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleUpload(file);
                e.target.value = "";
              }}
            />
            <Button type="button" size="sm" variant="default" asChild disabled={uploading}>
              <span className="cursor-pointer inline-flex items-center gap-1.5">
                <ImagePlus className="w-4 h-4" />
                {uploading ? "Uploading..." : "Upload image"}
              </span>
            </Button>
          </label>
          <Button type="button" size="sm" variant="outline" onClick={onRefresh} disabled={loading}>
            {loading ? "Loading..." : "Refresh"}
          </Button>
        </div>
      </div>

      {loading && items.length === 0 ? (
        <p className="text-sm text-muted-foreground py-6 text-center">Loading media library...</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground py-6 text-center">
          {items.length === 0 ? "No images uploaded yet." : "No matching images found."}
        </p>
      ) : (
        <div
          className={
            compact
              ? "grid gap-3 sm:grid-cols-2"
              : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          }
        >
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-border/70 bg-background/60 overflow-hidden flex flex-col"
            >
              <div className="aspect-video bg-muted/40 overflow-hidden">
                <img
                  src={item.url}
                  alt={item.label || "Uploaded media"}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              </div>
              <div className="p-3 flex-1 flex flex-col gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{item.label || "Untitled image"}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {new Date(item.createdAt).toLocaleString("en-US")}
                  </p>
                  <p className="text-[11px] text-muted-foreground truncate mt-0.5">{item.url}</p>
                </div>
                <div className="mt-auto pt-2 flex flex-wrap items-center gap-1.5">
                  {onSelect && (
                    <Button
                      type="button"
                      size="sm"
                      variant="default"
                      className="flex-1"
                      onClick={() => onSelect(item)}
                    >
                      {selectLabel}
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleCopy(item)}
                  >
                    {copiedId === item.id ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span className="ml-1">{copiedId === item.id ? "Copied" : "Copy"}</span>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    aria-label="Delete media"
                    onClick={() => onDeleteRequest(item)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
