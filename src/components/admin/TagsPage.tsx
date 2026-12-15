"use client";

import { useMemo, useState } from "react";
import { Merge, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { getErrorMessage } from "@/lib/errors";
import { useTagMutations, useTags } from "./queries";

type DialogState = { kind: "rename" | "merge"; sources: string[] } | { kind: "delete"; tag: string } | null;

export default function TagsPage() {
  const { toast } = useToast();
  const tags = useTags();
  const { merge, remove } = useTagMutations();
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialog, setDialog] = useState<DialogState>(null);
  const [target, setTarget] = useState("");

  const list = useMemo(() => {
    const f = filter.trim().toLowerCase();
    return (tags.data ?? []).filter((t) => !f || t.tag.toLowerCase().includes(f));
  }, [tags.data, filter]);

  const countOf = (tag: string) => tags.data?.find((t) => t.tag === tag)?.count ?? 0;

  const openMerge = (kind: "rename" | "merge", sources: string[]) => {
    setTarget(kind === "rename" ? sources[0] : [...sources].sort((a, b) => countOf(b) - countOf(a))[0]);
    setDialog({ kind, sources });
  };

  const confirm = async () => {
    if (!dialog) return;
    try {
      if (dialog.kind === "delete") {
        const r = await remove.mutateAsync(dialog.tag);
        toast({ title: `Removed "${dialog.tag}" from ${r.updated} post${r.updated === 1 ? "" : "s"}` });
      } else {
        if (!target.trim()) return;
        const r = await merge.mutateAsync({ sources: dialog.sources, target: target.trim() });
        toast({ title: `${dialog.kind === "rename" ? "Renamed" : "Merged"} · ${r.updated} post${r.updated === 1 ? "" : "s"} updated` });
      }
      setSelected(new Set());
      setDialog(null);
    } catch (err: unknown) {
      toast({ title: "Tag change failed", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  const busy = merge.isPending || remove.isPending;

  return (
    <Card className="border-border bg-card admin-surface">
      <CardHeader className="space-y-1">
        <CardTitle className="font-display text-xl">Tags</CardTitle>
        <p className="text-sm text-muted-foreground">
          Rename a tag, merge duplicates (for example &ldquo;SEO&rdquo; and &ldquo;seo&rdquo;), or remove a tag from every post.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Input className="max-w-xs" placeholder="Filter tags…" value={filter} onChange={(e) => setFilter(e.target.value)} />
          <span className="text-sm text-muted-foreground mr-auto">
            {tags.data?.length ?? 0} tags{selected.size ? ` · ${selected.size} selected` : ""}
          </span>
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            disabled={selected.size < 2}
            onClick={() => openMerge("merge", [...selected])}
          >
            <Merge className="h-3.5 w-3.5" />
            Merge selected
          </Button>
        </div>

        {tags.isLoading ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : list.length === 0 ? (
          <p className="text-muted-foreground">{filter ? "No tags match." : "No posts have tags yet."}</p>
        ) : (
          <div className="rounded-xl border border-border/70 divide-y divide-border/60">
            {list.map((t) => (
              <div key={t.tag} className="flex items-center gap-3 px-3 py-2">
                <Checkbox
                  checked={selected.has(t.tag)}
                  onCheckedChange={(on) =>
                    setSelected((prev) => {
                      const next = new Set(prev);
                      if (on) next.add(t.tag);
                      else next.delete(t.tag);
                      return next;
                    })
                  }
                  aria-label={`Select ${t.tag}`}
                />
                <span className="font-medium">{t.tag}</span>
                <span className="text-xs text-muted-foreground mr-auto">
                  {t.count} post{t.count === 1 ? "" : "s"}
                </span>
                <Button size="sm" variant="ghost" className="gap-1" onClick={() => openMerge("rename", [t.tag])}>
                  <Pencil className="h-3.5 w-3.5" />
                  Rename
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="gap-1 text-destructive hover:text-destructive"
                  onClick={() => setDialog({ kind: "delete", tag: t.tag })}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={!!dialog} onOpenChange={(open) => !open && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {dialog?.kind === "rename" ? "Rename tag" : dialog?.kind === "merge" ? "Merge tags" : "Remove tag?"}
            </DialogTitle>
          </DialogHeader>
          {dialog?.kind === "delete" ? (
            <p className="text-sm text-muted-foreground">
              &ldquo;{dialog.tag}&rdquo; is removed from {countOf(dialog.tag)} post{countOf(dialog.tag) === 1 ? "" : "s"}. The
              posts themselves stay.
            </p>
          ) : dialog ? (
            <div className="space-y-3">
              {dialog.kind === "merge" && (
                <p className="text-sm text-muted-foreground">
                  Posts tagged {dialog.sources.map((s) => `“${s}”`).join(", ")} will carry only the tag below.
                </p>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="tag-target">{dialog.kind === "rename" ? "New name" : "Merge into"}</Label>
                <Input
                  id="tag-target"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void confirm()}
                  autoFocus
                />
                {dialog.kind === "rename" && tags.data?.some((t) => t.tag !== dialog.sources[0] && t.tag.toLowerCase() === target.trim().toLowerCase()) && (
                  <p className="text-[11px] text-muted-foreground">This tag exists already: the two will be merged.</p>
                )}
              </div>
            </div>
          ) : null}
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setDialog(null)}>
              Cancel
            </Button>
            <Button
              variant={dialog?.kind === "delete" ? "destructive" : "default"}
              disabled={busy || (dialog?.kind !== "delete" && !target.trim())}
              onClick={() => void confirm()}
            >
              {dialog?.kind === "rename" ? "Rename" : dialog?.kind === "merge" ? "Merge" : "Remove"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
