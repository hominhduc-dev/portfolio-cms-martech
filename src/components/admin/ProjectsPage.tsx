"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import { apiFetch } from "@/lib/api";
import { getErrorMessage } from "@/lib/errors";
import { adminKeys, revalidateSite, useProjects } from "./queries";
import { useGuard, useUnsavedChanges } from "./unsaved";
import type { ProjectItem } from "./types";

type ProjectForm = {
  title: string;
  summary: string;
  year: string;
  role: string;
  tags: string;
  highlights: string;
  link: string;
  order: number;
  published: boolean;
};

const emptyProject: ProjectForm = {
  title: "",
  summary: "",
  year: "",
  role: "",
  tags: "",
  highlights: "",
  link: "",
  order: 0,
  published: true,
};

const projectToForm = (project: ProjectItem): ProjectForm => ({
  title: project.title,
  summary: project.summary,
  year: project.year,
  role: project.role,
  tags: project.tags.join(", "),
  highlights: project.highlights.join("\n"),
  link: project.link || "",
  order: project.order ?? 0,
  published: project.published ?? true,
});

export default function ProjectsPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const guard = useGuard();
  const projects = useProjects();
  const [form, setForm] = useState<ProjectForm>(emptyProject);
  const [snapshot, setSnapshot] = useState(JSON.stringify(emptyProject));
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ProjectItem | null>(null);

  const dirty = JSON.stringify(form) !== snapshot;
  useUnsavedChanges(dirty, () => setForm(JSON.parse(snapshot)));

  const load = (next: ProjectForm, id: number | null) => {
    setForm(next);
    setSnapshot(JSON.stringify(next));
    setEditingId(id);
  };

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: adminKeys.projects() });
    void revalidateSite(["projects", "sitemap"]);
  };

  const submit = async () => {
    if (!form.title.trim() || !form.summary.trim() || !form.year.trim() || !form.role.trim()) {
      toast({ title: "Title, summary, year and role are required", variant: "destructive" });
      return;
    }
    const payload = {
      title: form.title.trim(),
      summary: form.summary.trim(),
      year: form.year.trim(),
      role: form.role.trim(),
      tags: form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      highlights: form.highlights
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean),
      link: form.link.trim() || undefined,
      order: Number.isNaN(Number(form.order)) ? 0 : Number(form.order),
      published: form.published,
    };

    setSaving(true);
    try {
      const result = await apiFetch<ProjectItem>(editingId ? `/admin/projects/${editingId}` : "/admin/projects", {
        method: editingId ? "PUT" : "POST",
        body: JSON.stringify(payload),
      });
      load(projectToForm(result), result.id);
      toast({ title: editingId ? "Project updated" : "Project created" });
      refresh();
    } catch (err: unknown) {
      toast({ title: "Save failed", description: getErrorMessage(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const submitRef = useRef(submit);
  submitRef.current = submit;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void submitRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const remove = async (project: ProjectItem) => {
    try {
      await apiFetch(`/admin/projects/${project.id}`, { method: "DELETE" });
      if (editingId === project.id) load(emptyProject, null);
      toast({ title: "Project deleted" });
      refresh();
    } catch (err: unknown) {
      toast({ title: "Delete failed", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  const field = (key: keyof ProjectForm) => ({
    value: form[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value })),
  });

  return (
    <>
      <Card className="border-border bg-card admin-surface">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <CardTitle className="font-display text-xl">{editingId ? "Edit project" : "Create project"}</CardTitle>
              {dirty && <Badge variant="secondary">Unsaved</Badge>}
            </div>
            <p className="text-sm text-muted-foreground">Showcase your work on the Projects page. (Ctrl+S to save)</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => guard(() => load(emptyProject, null))}>
            New project
          </Button>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="project-title">Title</Label>
                <Input id="project-title" {...field("title")} placeholder="Project name" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-year">Year</Label>
                <Input id="project-year" {...field("year")} placeholder="2025" />
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="project-role">Role</Label>
                <Input id="project-role" {...field("role")} placeholder="Product + Engineering" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-link">Project link (optional)</Label>
                <Input id="project-link" {...field("link")} placeholder="https://" />
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="project-tags">Tags (comma separated)</Label>
                <Input id="project-tags" {...field("tags")} placeholder="React, Automation, CRM" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-order">Order</Label>
                <Input
                  id="project-order"
                  type="number"
                  value={form.order}
                  onChange={(e) => setForm((prev) => ({ ...prev, order: Number(e.target.value || 0) }))}
                />
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="project-summary">Summary</Label>
                <Textarea id="project-summary" rows={4} {...field("summary")} placeholder="Short summary for the project card." />
              </div>
              <div className="space-y-2">
                <Label htmlFor="project-highlights">Highlights (one per line)</Label>
                <Textarea id="project-highlights" rows={4} {...field("highlights")} placeholder={"Key outcome\nResult or metric"} />
              </div>
            </div>
            <div className="flex h-10 max-w-sm items-center justify-between rounded-lg border border-border/60 px-3">
              <span className="text-sm text-muted-foreground">Visible on site</span>
              <Switch checked={form.published} onCheckedChange={(checked) => setForm((prev) => ({ ...prev, published: checked }))} />
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : editingId ? "Update project" : "Create project"}
              </Button>
              {editingId && (
                <Button type="button" variant="outline" onClick={() => guard(() => load(emptyProject, null))}>
                  Cancel edit
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="border-border bg-card admin-surface">
        <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="font-display text-xl">Projects list</CardTitle>
            <p className="text-sm text-muted-foreground">Edit, reorder, or unpublish projects.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void projects.refetch()} disabled={projects.isFetching}>
            {projects.isFetching ? "Refreshing…" : "Refresh"}
          </Button>
        </CardHeader>
        <CardContent>
          {projects.isLoading ? (
            <p className="text-muted-foreground">Loading…</p>
          ) : !projects.data?.length ? (
            <p className="text-muted-foreground">No projects yet.</p>
          ) : (
            <div className="space-y-3">
              {projects.data.map((project) => (
                <div
                  key={project.id}
                  className="rounded-lg border border-border/70 bg-background/60 p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-foreground">{project.title}</p>
                      <Badge variant={project.published ? "default" : "secondary"}>{project.published ? "Published" : "Hidden"}</Badge>
                      <Badge variant="outline">{project.year}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{project.role}</p>
                    {project.tags.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {project.tags.map((tag) => (
                          <Badge key={tag} variant="outline">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {project.link && (
                      <Button variant="secondary" size="sm" asChild>
                        <a href={project.link} target="_blank" rel="noreferrer">
                          View
                        </a>
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        guard(() => {
                          load(projectToForm(project), project.id);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        })
                      }
                    >
                      Edit
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => setPendingDelete(project)}>
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!pendingDelete} onOpenChange={(open) => !open && setPendingDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete project?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            &ldquo;{pendingDelete?.title}&rdquo; will be deleted. This cannot be undone.
          </p>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (pendingDelete) await remove(pendingDelete);
                setPendingDelete(null);
              }}
            >
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
