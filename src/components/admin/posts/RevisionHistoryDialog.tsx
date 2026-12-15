"use client";

import { useEffect, useState } from "react";
import { History } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/components/ui/use-toast";
import { apiFetch } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "../post-utils";
import { fetchRevision, useRevisions } from "../queries";
import type { Revision } from "../types";

type Props = {
  postId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Loads the version into the editor; nothing is saved until the user saves. */
  onRestore: (revision: Revision) => void;
};

export default function RevisionHistoryDialog({ postId, open, onOpenChange, onRestore }: Props) {
  const { toast } = useToast();
  const revisions = useRevisions(postId, open);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [revision, setRevision] = useState<Revision | null>(null);
  const [html, setHtml] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setSelectedId(null);
      setRevision(null);
      setHtml("");
    }
  }, [open]);

  useEffect(() => {
    if (!selectedId) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const rev = await fetchRevision(postId, selectedId);
        const rendered = await apiFetch<{ html: string }>("/admin/posts/preview", {
          method: "POST",
          body: JSON.stringify({ body: rev.data.body ?? "", title: null, excerpt: null, heroImageUrl: null }),
        });
        if (cancelled) return;
        setRevision(rev);
        setHtml(rendered.html);
      } catch (err: unknown) {
        if (!cancelled) toast({ title: "Could not load this version", description: getErrorMessage(err), variant: "destructive" });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [postId, selectedId, toast]);

  const list = revisions.data ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-4 w-4" />
            Version history
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground -mt-2">
          A version is kept every time you save (the last 50). Restoring loads it into the editor; save to keep it.
        </p>
        <div className="grid gap-4 md:grid-cols-[260px_minmax(0,1fr)] min-h-[420px]">
          <ScrollArea className="max-h-[60vh] rounded-lg border border-border/70">
            {revisions.isLoading ? (
              <p className="p-3 text-sm text-muted-foreground">Loading…</p>
            ) : list.length === 0 ? (
              <p className="p-3 text-sm text-muted-foreground">No saved versions yet.</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {list.map((rev, index) => (
                  <li key={rev.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(rev.id)}
                      className={`w-full text-left px-3 py-2.5 hover:bg-muted/50 ${selectedId === rev.id ? "bg-primary/10" : ""}`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{formatDateTime(rev.createdAt)}</span>
                        {index === 0 && (
                          <Badge variant="outline" className="text-[10px]">
                            Current
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{rev.title}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {rev.status === "PUBLISHED" ? "Published" : "Draft"} · /{rev.slug}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </ScrollArea>

          <div className="rounded-lg border border-border/70 min-w-0 flex flex-col">
            {!selectedId ? (
              <p className="p-4 text-sm text-muted-foreground">Choose a version to preview it.</p>
            ) : loading || !revision ? (
              <p className="p-4 text-sm text-muted-foreground">Loading version…</p>
            ) : (
              <>
                <ScrollArea className="max-h-[52vh] p-4">
                  <h2 className="font-display text-2xl font-bold mb-2">{revision.data.title}</h2>
                  {revision.data.excerpt && <p className="text-muted-foreground mb-4">{revision.data.excerpt}</p>}
                  <div className="prose prose-sm dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: html }} />
                </ScrollArea>
                <div className="border-t border-border/70 p-3 flex justify-end">
                  <Button
                    onClick={() => {
                      onRestore(revision);
                      onOpenChange(false);
                    }}
                  >
                    Restore this version
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
