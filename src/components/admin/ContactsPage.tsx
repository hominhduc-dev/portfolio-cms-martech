"use client";

import { useEffect, useState } from "react";
import { Mail, MailOpen, Reply, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import { getErrorMessage } from "@/lib/errors";
import { formatDateTime } from "./post-utils";
import { useContactMutations, useContacts, type ContactListParams } from "./queries";

type Filter = ContactListParams["status"];

export default function ContactsPage() {
  const { toast } = useToast();
  const [status, setStatus] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [pendingDelete, setPendingDelete] = useState<number[] | null>(null);
  const pageSize = 20;

  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => setPage(1), [status, q]);
  useEffect(() => setSelected(new Set()), [status, q, page]);

  const { data, isLoading, isFetching } = useContacts({ page, pageSize, status, q: q || undefined });
  const { setRead, bulk } = useContactMutations();
  const messages = data?.data ?? [];
  const total = data?.meta.total ?? 0;
  const unread = data?.meta.unread ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const allOnPage = messages.length > 0 && messages.every((m) => selected.has(m.id));

  const runBulk = async (action: "read" | "unread" | "delete", ids: number[]) => {
    try {
      const r = await bulk.mutateAsync({ ids, action });
      const verb = action === "delete" ? "Deleted" : action === "read" ? "Marked as read" : "Marked as unread";
      toast({ title: `${verb}: ${r.updated} message${r.updated === 1 ? "" : "s"}` });
      setSelected(new Set());
    } catch (err: unknown) {
      toast({ title: "Update failed", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  const toggleRead = async (id: number, read: boolean) => {
    try {
      await setRead.mutateAsync({ id, read });
    } catch (err: unknown) {
      toast({ title: "Update failed", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  return (
    <Card className="border-border bg-card admin-surface">
      <CardHeader className="space-y-1">
        <CardTitle className="font-display text-xl">Contacts</CardTitle>
        <p className="text-sm text-muted-foreground">
          Messages from the contact form · {unread} unread
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs value={status} onValueChange={(v) => setStatus(v as Filter)}>
            <TabsList>
              <TabsTrigger value="all">All</TabsTrigger>
              <TabsTrigger value="unread">Unread{unread ? ` (${unread})` : ""}</TabsTrigger>
              <TabsTrigger value="read">Read</TabsTrigger>
            </TabsList>
          </Tabs>
          <Input
            className="max-w-xs"
            placeholder="Search name, email or message…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-muted/30 px-3 py-2">
          <Checkbox
            checked={allOnPage}
            onCheckedChange={(on) => setSelected(on ? new Set(messages.map((m) => m.id)) : new Set())}
            aria-label="Select all messages on this page"
            disabled={!messages.length}
          />
          <span className="text-sm text-muted-foreground mr-auto">
            {selected.size ? `${selected.size} selected` : "Select all on this page"}
          </span>
          <Button size="sm" variant="outline" className="gap-1" disabled={!selected.size} onClick={() => void runBulk("read", [...selected])}>
            <MailOpen className="h-3.5 w-3.5" />
            Mark read
          </Button>
          <Button size="sm" variant="outline" className="gap-1" disabled={!selected.size} onClick={() => void runBulk("unread", [...selected])}>
            <Mail className="h-3.5 w-3.5" />
            Mark unread
          </Button>
          <Button size="sm" variant="destructive" className="gap-1" disabled={!selected.size} onClick={() => setPendingDelete([...selected])}>
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        </div>

        {isLoading ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : messages.length === 0 ? (
          <p className="text-muted-foreground">{q || status !== "all" ? "No messages match." : "No messages yet."}</p>
        ) : (
          <div className="space-y-3">
            {messages.map((m) => {
              const isUnread = !m.readAt;
              return (
                <div
                  key={m.id}
                  className={`rounded-lg border p-4 flex gap-3 ${
                    isUnread ? "border-primary/40 bg-primary/5" : "border-border/70 bg-background/60"
                  }`}
                >
                  <Checkbox
                    className="mt-1"
                    checked={selected.has(m.id)}
                    onCheckedChange={(on) =>
                      setSelected((prev) => {
                        const next = new Set(prev);
                        if (on) next.add(m.id);
                        else next.delete(m.id);
                        return next;
                      })
                    }
                    aria-label={`Select message from ${m.name}`}
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      {isUnread && <span className="h-2 w-2 rounded-full bg-primary" aria-label="Unread" />}
                      <p className={isUnread ? "font-semibold" : "font-medium"}>{m.name}</p>
                      <Badge variant="outline">{m.email}</Badge>
                      <span className="text-xs text-muted-foreground">{formatDateTime(m.createdAt)}</span>
                    </div>
                    <p className="text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap break-words">{m.message}</p>
                  </div>
                  <div className="flex flex-col sm:flex-row items-end sm:items-start gap-2 shrink-0">
                    <Button size="sm" variant="outline" className="gap-1" asChild>
                      <a
                        href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent("Re: your message")}`}
                        onClick={() => isUnread && void toggleRead(m.id, true)}
                      >
                        <Reply className="h-3.5 w-3.5" />
                        Reply
                      </a>
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => void toggleRead(m.id, isUnread)}>
                      {isUnread ? "Mark read" : "Mark unread"}
                    </Button>
                    <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setPendingDelete([m.id])}>
                      Delete
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>
            Page {page} / {totalPages} ({total} message{total === 1 ? "" : "s"}){isFetching && !isLoading ? " · refreshing…" : ""}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Prev
            </Button>
            <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      </CardContent>

      <Dialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Delete {pendingDelete?.length === 1 ? "message" : `${pendingDelete?.length} messages`}?
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">This cannot be undone.</p>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={bulk.isPending}
              onClick={async () => {
                if (pendingDelete) await runBulk("delete", pendingDelete);
                setPendingDelete(null);
              }}
            >
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
