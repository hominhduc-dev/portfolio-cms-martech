"use client";
import LandingEditor, {storageKey} from "./LandingEditor";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { ThemeToggle } from "@/components/ThemeToggle";
import RichTextEditor, { getHtmlFromJson } from "@/components/RichTextEditor";
import { JSONContent } from "@tiptap/react";
import { Textarea } from "@/components/ui/textarea";

type PostStatus = "DRAFT" | "PUBLISHED";

interface Post {
  id: number;
  title: string;
  slug: string;
  excerpt?: string | null;
  body: string | JSONContent;
  tags: string[];
  heroImageUrl?: string | null;
  heroImagePath?: string | null;
  status: PostStatus;
  featured: boolean;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

interface PostsResponse {
  data: Post[];
  meta: { page: number; pageSize: number; total: number };
}

type ProjectItem = {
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
};

type ProjectFormState = {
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

interface MediaItem {
  id: number;
  url: string;
  path?: string | null;
  label?: string | null;
  createdAt: string;
}

const emptyPost = {
  title: "",
  slug: "",
  excerpt: "",
  body: null as JSONContent | null,
  tags: "",
  status: "PUBLISHED" as PostStatus,
  heroImageUrl: "",
  heroImagePath: "",
  featured: false,
};

const emptyProject: ProjectFormState = {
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

const AdminDashboard = () => {
  const router = useRouter();
  const { toast } = useToast();

  const [posts, setPosts] = useState<Post[]>([]);
  const [meta, setMeta] = useState<{ page: number; pageSize: number; total: number }>({
    page: 1,
    pageSize: 10,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [projectSaving, setProjectSaving] = useState(false);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [form, setForm] = useState({ ...emptyPost });
  const [projectForm, setProjectForm] = useState({ ...emptyProject });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingProjectId, setEditingProjectId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | PostStatus>("ALL");
  const [tagFilter, setTagFilter] = useState("");
  const [editorReady, setEditorReady] = useState(false);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [label, setLabel] = useState("");
  const [activeView, setActiveView] = useState<"create" | "manage" | "projects" | "landing" | "contacts">("create");
  const [pendingDeletePost, setPendingDeletePost] = useState<{ id: number; title: string } | null>(null);
  const [pendingDeleteMedia, setPendingDeleteMedia] = useState<MediaItem | null>(null);
  const [pendingDeleteProject, setPendingDeleteProject] = useState<ProjectItem | null>(null);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectsFetched, setProjectsFetched] = useState(false);
  const [contacts, setContacts] = useState<
    { id: number; name: string; email: string; message: string; createdAt: string }[]
  >([]);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [contactsFetched, setContactsFetched] = useState(false);

  const token = getToken();
  const draftKey = editingId ? `draft_edit_${editingId}` : "draft_new";
  const emptyDoc: JSONContent = { type: "doc", content: [{ type: "paragraph", content: [] }] };

  const nodeText = (node?: JSONContent): string => {
    if (!node) return "";
    if (typeof node.text === "string") return node.text;
    if (Array.isArray(node.content)) return node.content.map((child) => nodeText(child)).join("");
    return "";
  };

  const derivePostParts = (doc: JSONContent) => {
    let title = "";
    let excerpt = "";
    const blocks = Array.isArray(doc.content) ? doc.content : [];

    for (const block of blocks) {
      const text = nodeText(block).trim();
      if (!text) continue;
      if (!title) {
        title = text;
        continue;
      }
      if (!excerpt) {
        excerpt = text;
        break;
      }
    }

    // Keep the body exactly as written; do not strip the first two lines
    const cleanedDoc: JSONContent = doc || { type: "doc", content: [] };
    return { title, excerpt, cleanedDoc };
  };

  const toJsonContent = (input: unknown): JSONContent => {
    if (!input) return emptyDoc;
    if (typeof input === "string") {
      try {
        const parsed = JSON.parse(input);
        return parsed as JSONContent;
      } catch {
        return emptyDoc;
      }
    }
    return (input as JSONContent) || emptyDoc;
  };

  const setProjectFormFromItem = (project: ProjectItem) => {
    setProjectForm({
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
  };

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("q", search);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (tagFilter) params.set("tags", tagFilter);
      params.set("page", meta.page.toString());
      params.set("pageSize", meta.pageSize.toString());

      const res = await apiFetch<PostsResponse>(`/admin/posts?${params.toString()}`);
      setPosts(res.data);
      setMeta(res.meta);
    } catch (err: unknown) {
      const message = getErrorMessage(err);
      if (message.toLowerCase().includes("unauthorized")) {
        clearToken();
        router.push("/admin/login");
      } else {
        toast({ title: "Failed to load posts", description: message, variant: "destructive" });
      }
    } finally {
      setLoading(false);
    }
  }, [router, toast, search, statusFilter, tagFilter, meta.page, meta.pageSize]);

  const fetchMedia = useCallback(async () => {
    setMediaLoading(true);
    try {
      const res = await apiFetch<{ data: MediaItem[] }>("/admin/upload");
      setMedia(res.data);
    } catch (err: unknown) {
      toast({ title: "Failed to load media library", description: getErrorMessage(err), variant: "destructive" });
    } finally {
      setMediaLoading(false);
    }
  }, [toast]);

  const fetchContacts = useCallback(async () => {
    setContactsLoading(true);
    try {
      const res = await apiFetch<{ data: { id: number; name: string; email: string; message: string; createdAt: string }[] }>(
        "/admin/contact",
      );
      setContacts(res.data);
      setContactsFetched(true);
    } catch (err: unknown) {
      toast({ title: "Failed to load contacts", description: getErrorMessage(err), variant: "destructive" });
    } finally {
      setContactsLoading(false);
    }
  }, [toast]);

  const fetchProjects = useCallback(async () => {
    setProjectsLoading(true);
    try {
      const res = await apiFetch<{ data: ProjectItem[] }>("/admin/projects");
      setProjects(res.data);
      setProjectsFetched(true);
    } catch (err: unknown) {
      toast({ title: "Failed to load projects", description: getErrorMessage(err), variant: "destructive" });
    } finally {
      setProjectsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!token) {
      router.push("/admin/login");
      return;
    }
    fetchPosts();
    setEditorReady(true);
  }, [token, fetchPosts, router]);

  useEffect(() => {
    if (activeView === "projects" && !projectsFetched && !projectsLoading) {
      fetchProjects();
    }
    if (activeView === "contacts" && !contactsFetched && !contactsLoading) {
      fetchContacts();
    }
  }, [
    activeView,
    projectsFetched,
    projectsLoading,
    fetchProjects,
    contactsFetched,
    contactsLoading,
    fetchContacts,
  ]);

  useEffect(() => {
    const saved = localStorage.getItem(draftKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setForm({ ...emptyPost, ...parsed, body: toJsonContent(parsed.body) });
      } catch {
        // ignore
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  useEffect(() => {
    localStorage.setItem(draftKey, JSON.stringify(form));
  }, [form, draftKey]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const bodyJson = toJsonContent(form.body);
      const { title, excerpt, cleanedDoc } = derivePostParts(bodyJson);

      if (!title) {
        toast({ title: "Title is required", description: "Add a first line in the editor for the title.", variant: "destructive" });
        setSaving(false);
        return;
      }

      const payload = {
        title,
        slug: form.slug || undefined,
        excerpt: excerpt || undefined,
        body: JSON.stringify(cleanedDoc),
        tags: form.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        status: form.status,
        heroImageUrl: form.heroImageUrl || undefined,
        heroImagePath: form.heroImagePath || undefined,
        featured: form.featured,
        publishedAt: form.status === "PUBLISHED" ? new Date().toISOString() : undefined,
      };

      if (editingId) {
        const updated = await apiFetch<Post>(`/admin/posts/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast({ title: "Post updated" });
        setForm({
          title: updated.title,
          slug: updated.slug,
          excerpt: updated.excerpt || "",
          body: toJsonContent(updated.body),
          tags: updated.tags.join(", "),
          status: updated.status,
          heroImageUrl: updated.heroImageUrl || "",
          heroImagePath: updated.heroImagePath || "",
          featured: updated.featured,
        });
      } else {
        await apiFetch("/admin/posts", { method: "POST", body: JSON.stringify(payload) });
        toast({ title: "Post created" });
        localStorage.removeItem(draftKey);
        setMeta((prev) => ({ ...prev, page: 1 }));
      }
      fetchPosts();
    } catch (err: unknown) {
      toast({ title: "Save failed", description: getErrorMessage(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (post: Post) => {
    setActiveView("create");
    setEditingId(post.id);
    setForm({
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt || "",
      body: toJsonContent(post.body),
      tags: post.tags.join(", "),
      status: post.status,
      heroImageUrl: post.heroImageUrl || "",
      heroImagePath: post.heroImagePath || "",
      featured: post.featured,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id: number) => {
    try {
      await apiFetch(`/admin/posts/${id}`, { method: "DELETE" });
      toast({ title: "Post deleted" });
      fetchPosts();
    } catch (err: unknown) {
      toast({ title: "Delete failed", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  const handleUpload = async (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    if (label) formData.append("label", label);
    try {
      const res = await apiFetch<{ url: string; path?: string }>("/admin/upload", {
        method: "POST",
        body: formData,
      });
      setForm((prev) => ({ ...prev, heroImageUrl: res.url, heroImagePath: res.path || "" }));
      toast({ title: "Image uploaded" });
      fetchMedia();
    } catch (err: unknown) {
      toast({ title: "Upload failed", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  const saveProject = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!projectForm.title.trim() || !projectForm.summary.trim()) {
      toast({ title: "Title and summary are required", variant: "destructive" });
      return;
    }
    if (!projectForm.year.trim() || !projectForm.role.trim()) {
      toast({ title: "Year and role are required", variant: "destructive" });
      return;
    }

    const payload = {
      title: projectForm.title.trim(),
      summary: projectForm.summary.trim(),
      year: projectForm.year.trim(),
      role: projectForm.role.trim(),
      tags: projectForm.tags
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      highlights: projectForm.highlights
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
      link: projectForm.link.trim() || undefined,
      order: Number.isNaN(Number(projectForm.order)) ? 0 : Number(projectForm.order),
      published: projectForm.published,
    };

    setProjectSaving(true);
    try {
      if (editingProjectId) {
        const updated = await apiFetch<ProjectItem>(`/admin/projects/${editingProjectId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        setProjectFormFromItem(updated);
        toast({ title: "Project updated" });
      } else {
        const created = await apiFetch<ProjectItem>("/admin/projects", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setProjects((prev) => [created, ...prev]);
        setEditingProjectId(created.id);
        setProjectFormFromItem(created);
        toast({ title: "Project created" });
      }
      fetchProjects();
    } catch (err: unknown) {
      toast({ title: "Save failed", description: getErrorMessage(err), variant: "destructive" });
    } finally {
      setProjectSaving(false);
    }
  };

  const handleProjectEdit = (project: ProjectItem) => {
    setActiveView("projects");
    setEditingProjectId(project.id);
    setProjectFormFromItem(project);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleProjectDelete = async (projectId: number) => {
    try {
      await apiFetch(`/admin/projects/${projectId}`, { method: "DELETE" });
      setProjects((prev) => prev.filter((item) => item.id !== projectId));
      toast({ title: "Project deleted" });
    } catch (err: unknown) {
      toast({ title: "Delete failed", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  const displayedTags = useMemo(() => {
    const all = new Set<string>();
    posts.forEach((p) => p.tags.forEach((t) => all.add(t)));
    return Array.from(all);
  }, [posts]);

  const handleLogout = () => {
    sessionStorage.removeItem(storageKey);
    clearToken();
    router.push("/admin/login");
  };

  const totalPages = Math.max(1, Math.ceil(meta.total / meta.pageSize));

  const toolbarId = "custom-quill-toolbar";

  const quillModules = useMemo(
    () => ({
      toolbar: {
        container: `#${toolbarId}`,
      },
      history: { delay: 500, maxStack: 100, userOnly: true },
    }),
    [],
  );

  const quillFormats = [
    "header",
    "font",
    "size",
    "bold",
    "italic",
    "underline",
    "strike",
    "color",
    "background",
    "script",
    "list",
    "bullet",
    "indent",
    "align",
    "blockquote",
    "code-block",
    "link",
  ];

  const previewDoc = toJsonContent(form.body);
  const previewParts = derivePostParts(previewDoc);
  const stripHeroImages = (node: JSONContent, heroImageUrl?: string | null): JSONContent | null => {
    if (node.type === "image" && heroImageUrl && (node as { attrs?: { src?: string } }).attrs?.src === heroImageUrl) {
      return null;
    }
    if (Array.isArray(node.content)) {
      const next = node.content
        .map((child) => stripHeroImages(child as JSONContent, heroImageUrl))
        .filter(Boolean) as JSONContent[];
      return { ...node, content: next };
    }
    return node;
  };

  const stripMetaFromDoc = (doc: JSONContent, heroImageUrl?: string | null) => {
    const content = Array.isArray(doc.content) ? [...doc.content] : [];
    let skipped = 0;
    const cleaned: JSONContent[] = [];

    for (const node of content) {
      const text = nodeText(node).trim();
      if (text.length > 0 && skipped < 2) {
        skipped += 1; // skip title + excerpt blocks when rendering preview body
        continue;
      }
      const cleanedNode = stripHeroImages(node, heroImageUrl);
      if (cleanedNode) cleaned.push(cleanedNode);
    }

    return { ...doc, content: cleaned };
  };
  const previewCleanedDoc = stripMetaFromDoc(previewDoc, form.heroImageUrl || "");
  const previewHtml = getHtmlFromJson(previewCleanedDoc);
  const hasBody =
    Array.isArray(previewParts.cleanedDoc.content) &&
    previewParts.cleanedDoc.content.some((block) => nodeText(block).trim().length > 0);

  return (
    <>
    <div className="min-h-screen bg-gradient-subtle text-foreground pb-16 admin-shell">
      
      <header className="sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur">
        <div className="container mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="brand">Content studio</p>
            <p className="text-sm text-muted-foreground">Manage blog & content</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <ThemeToggle />
            <Button variant="outline" size="sm" onClick={() => router.push("/")}>
              Back to site
            </Button>
            <Button variant="destructive" size="sm" onClick={handleLogout}>
              Log out
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 sm:px-6 pt-6 sm:pt-8 flex flex-col lg:flex-row gap-6 items-start">
        <aside className="w-full lg:w-64 shrink-0 lg:sticky lg:top-24">
          <Card className="border-border bg-card admin-surface">
            <CardHeader>
              <CardTitle className="font-display text-lg">Workspace</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2 lg:flex lg:flex-col">
              <Button
                variant={activeView === "create" ? "default" : "outline"}
                className="w-full justify-start"
                onClick={() => {
                  localStorage.removeItem("draft_new");
                  setEditingId(null);
                  setForm({ ...emptyPost });
                  setActiveView("create");
                }}
              >
                Create post
              </Button>
              <Button
                variant={activeView === "manage" ? "default" : "outline"}
                className="w-full justify-start"
                onClick={() => setActiveView("manage")}
              >
                Manage posts
              </Button>
              <Button
                variant={activeView === "projects" ? "default" : "outline"}
                className="w-full justify-start"
                onClick={() => setActiveView("projects")}
              >
                Projects
              </Button>
              <Button
                variant={activeView === "landing" ? "default" : "outline"}
                className="w-full justify-start"
                onClick={() => setActiveView("landing")}
              >
                Landing content
              </Button>
              <Button
                variant={activeView === "contacts" ? "default" : "outline"}
                className="w-full justify-start"
                onClick={() => setActiveView("contacts")}
              >
                Contacts
              </Button>
            </CardContent>
          </Card>
        </aside>

        <div className="flex-1 min-w-0 grid gap-6">
          {activeView === "create" && (
            <Card className="border-border bg-card admin-surface">
              <CardHeader>
                <CardTitle className="font-display text-xl">{editingId ? "Edit post" : "Create new post"}</CardTitle>
              </CardHeader>
              <CardContent>
                <form className="space-y-4" onSubmit={handleSubmit}>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Slug (optional)</Label>
                      <Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label>Status</Label>
                      <Select value={form.status} onValueChange={(v: PostStatus) => setForm({ ...form, status: v })}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="DRAFT">Draft</SelectItem>
                          <SelectItem value="PUBLISHED">Published</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Featured</Label>
                      <div className="flex h-10 items-center justify-between rounded-lg border border-border/60 px-3">
                        <span className="text-sm text-muted-foreground">Pin on top</span>
                        <Switch
                          checked={form.featured}
                          onCheckedChange={(checked) => setForm({ ...form, featured: checked })}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Content (WYSIWYG)</Label>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="text-muted-foreground">Rich text editor</span>
                      </div>
                    </div>
                    <div className="rounded-lg border border-border/60 bg-background/60 editor-shell">
                      {editorReady ? (
                        <RichTextEditor
                          value={form.body || emptyDoc}
                          onChange={(json) => setForm({ ...form, body: json })}
                          placeholder="Write content and format text..."
                          onImageUpload={async (file) => {
                            const formData = new FormData();
                            formData.append("file", file);
                            const res = await apiFetch<{ url: string }>("/admin/upload", {
                              method: "POST",
                              body: formData,
                            });
                            return res.url;
                          }}
                        />
                      ) : (
                        <div className="p-4 text-sm text-muted-foreground">Loading editor...</div>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Tags (comma separated)</Label>
                    <Input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
                  </div>
                  <div className="space-y-3 rounded-lg border border-border/60 p-3">
                    <p className="text-sm font-medium text-foreground">Cover image</p>
                    <div className="space-y-2">
                      <Label>Hero image URL</Label>
                      <Input
                        value={form.heroImageUrl}
                        onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
                        placeholder="https://..."
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Or upload an image</Label>
                      <Input
                        placeholder="Image label (optional)"
                        value={label}
                        onChange={(e) => setLabel(e.target.value)}
                      />
                      <Input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUpload(file);
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-center justify-end gap-3">
                      <Dialog onOpenChange={(open) => open && fetchMedia()}>
                        <DialogTrigger asChild>
                          <Button type="button" variant="outline" size="sm">
                            Media library
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-2xl">
                          <DialogHeader>
                            <DialogTitle>Media library</DialogTitle>
                          </DialogHeader>
                          <div className="h-80">
                            {mediaLoading ? (
                              <p className="text-muted-foreground text-sm">Loading...</p>
                            ) : media.length === 0 ? (
                              <p className="text-muted-foreground text-sm">No images yet.</p>
                            ) : (
                              <ScrollArea className="h-72">
                                <div className="space-y-3">
                                  {media.map((item) => (
                                    <div
                                      key={item.id}
                                      className="flex flex-col sm:flex-row sm:items-center gap-3 rounded border border-border/60 p-3 bg-background/60"
                                    >
                                      <img src={item.url} alt={item.label || ""} className="w-16 h-16 object-cover rounded" />
                                      <div className="flex-1 min-w-0 space-y-1">
                                        <p className="text-sm font-medium truncate">{item.label || "No label"}</p>
                                        <p className="text-xs text-muted-foreground break-all">{item.url}</p>
                                        <p className="text-[11px] text-muted-foreground">
                                          {new Date(item.createdAt).toLocaleString("en-US")}
                                        </p>
                                      </div>
                                      <div className="flex flex-col sm:items-end gap-2">
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          onClick={async () => {
                                            await navigator.clipboard.writeText(item.url);
                                            toast({ title: "Copied URL" });
                                          }}
                                        >
                                          Copy URL
                                        </Button>
                                      <Button
                                        type="button"
                                        size="sm"
                                        variant="destructive"
                                        onClick={() => setPendingDeleteMedia(item)}
                                      >
                                        Delete
                                      </Button>
                                    </div>
                                  </div>
                                  ))}
                                </div>
                              </ScrollArea>
                            )}
                          </div>
                        </DialogContent>
                      </Dialog>

                      <Dialog>
                        <DialogTrigger asChild>
                          <Button type="button" variant="secondary" size="sm">
                            Preview
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="max-w-5xl p-0">
                          <ScrollArea className="max-h-[80vh]">
                            <div className="p-6">
                              <DialogHeader className="mb-4">
                                <DialogTitle>Preview</DialogTitle>
                              </DialogHeader>
                              <div className="mx-auto w-full max-w-3xl space-y-6">
                                <div className="space-y-3">
                                  {!previewParts.title && (
                                    <p className="text-sm text-muted-foreground">Add a first line for the title to preview.</p>
                                  )}
                                  {previewParts.title && (
                                    <h1 className="font-display text-4xl md:text-5xl font-semibold leading-tight text-[#111] mt-0">
                                      {previewParts.title}
                                    </h1>
                                  )}
                                  {previewParts.excerpt && (
                                    <p className="text-[17px] leading-[1.65] text-[#222]">{previewParts.excerpt}</p>
                                  )}
                                </div>

                                {hasBody ? (
                                  <div
                                    className="prose prose-lg max-w-none text-foreground"
                                    dangerouslySetInnerHTML={{ __html: previewHtml }}
                                  />
                                ) : (
                                  <p className="text-sm text-muted-foreground">
                                    No body content yet. Start writing after the excerpt (third line onward).
                                  </p>
                                )}
                              </div>
                            </div>
                          </ScrollArea>
                        </DialogContent>
                      </Dialog>
                    </div>

                    <Button type="submit" className="w-full" disabled={saving}>
                      {saving ? "Saving..." : editingId ? "Update" : "Create"}
                    </Button>
                    {editingId && (
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full"
                        onClick={() => {
                          setEditingId(null);
                          setForm({ ...emptyPost });
                        }}
                      >
                        Cancel edit
                      </Button>
                    )}
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {activeView === "manage" && (
            <Card className="border-border bg-card admin-surface">
              <CardHeader className="flex flex-row items-center justify-between">
                <div className="space-y-1">
                  <CardTitle className="font-display text-xl">Posts</CardTitle>
                  <p className="text-sm text-muted-foreground">Search, filter, and paginate</p>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-4 gap-3 mb-4">
                  <Input
                    placeholder="Search title/body..."
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setMeta((prev) => ({ ...prev, page: 1 }));
                    }}
                  />
                  <Select
                    value={statusFilter}
                    onValueChange={(v: "ALL" | PostStatus) => {
                      setStatusFilter(v);
                      setMeta((prev) => ({ ...prev, page: 1 }));
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All</SelectItem>
                      <SelectItem value="PUBLISHED">Published</SelectItem>
                      <SelectItem value="DRAFT">Draft</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select
                    value={tagFilter || "__all"}
                    onValueChange={(v) => {
                      setTagFilter(v === "__all" ? "" : v);
                      setMeta((prev) => ({ ...prev, page: 1 }));
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Filter by tag" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all">All tags</SelectItem>
                      {displayedTags.map((tag) => (
                        <SelectItem key={tag} value={tag}>
                          {tag}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Select
                    value={String(meta.pageSize)}
                    onValueChange={(v) => setMeta((prev) => ({ ...prev, pageSize: Number(v), page: 1 }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[5, 10, 20, 50].map((n) => (
                        <SelectItem key={n} value={String(n)}>
                          {n} / page
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {loading ? (
                  <p className="text-muted-foreground">Loading...</p>
                ) : posts.length === 0 ? (
                  <p className="text-muted-foreground">No posts yet.</p>
                ) : (
                  <div className="space-y-4">
                    {posts.map((post) => (
                      <div
                        key={post.id}
                        className="rounded-xl border border-border bg-background/60 p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-3 flex-wrap">
                            <p className="font-semibold text-lg">{post.title}</p>
                            <Badge variant={post.status === "PUBLISHED" ? "default" : "secondary"}>
                              {post.status === "PUBLISHED" ? "Published" : "Draft"}
                            </Badge>
                            {post.featured && <Badge variant="outline">Featured</Badge>}
                          </div>
                          <p className="text-sm text-muted-foreground">{post.slug}</p>
                          {post.tags.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {post.tags.map((tag) => (
                                <Badge key={tag} variant="outline">
                                  {tag}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <Button variant="secondary" size="sm" disabled={!post.slug} asChild>
                            <Link href={post.slug ? `/blog/${post.slug}` : "#"} target="_blank" rel="noreferrer">
                              View
                            </Link>
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => handleEdit(post)}>
                            Edit
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => setPendingDeletePost({ id: post.id, title: post.title })}
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <span>
                        Page {meta.page} / {totalPages} (total {meta.total})
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={meta.page <= 1}
                          onClick={() => setMeta((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
                        >
                          Prev
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={meta.page >= totalPages}
                          onClick={() => setMeta((prev) => ({ ...prev, page: prev.page + 1 }))}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {activeView === "projects" && (
            <>
              <Card className="border-border bg-card admin-surface">
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <CardTitle className="font-display text-xl">
                      {editingProjectId ? "Edit project" : "Create project"}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">Showcase your work on the Projects page.</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingProjectId(null);
                      setProjectForm({ ...emptyProject });
                    }}
                  >
                    New project
                  </Button>
                </CardHeader>
                <CardContent>
                  <form className="space-y-4" onSubmit={saveProject}>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Title</Label>
                        <Input
                          value={projectForm.title}
                          onChange={(e) => setProjectForm((prev) => ({ ...prev, title: e.target.value }))}
                          placeholder="Project name"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Year</Label>
                        <Input
                          value={projectForm.year}
                          onChange={(e) => setProjectForm((prev) => ({ ...prev, year: e.target.value }))}
                          placeholder="2025"
                        />
                      </div>
                    </div>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Role</Label>
                        <Input
                          value={projectForm.role}
                          onChange={(e) => setProjectForm((prev) => ({ ...prev, role: e.target.value }))}
                          placeholder="Product + Engineering"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Project link (optional)</Label>
                        <Input
                          value={projectForm.link}
                          onChange={(e) => setProjectForm((prev) => ({ ...prev, link: e.target.value }))}
                          placeholder="https://"
                        />
                      </div>
                    </div>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Tags (comma separated)</Label>
                        <Input
                          value={projectForm.tags}
                          onChange={(e) => setProjectForm((prev) => ({ ...prev, tags: e.target.value }))}
                          placeholder="React, Automation, CRM"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Order</Label>
                        <Input
                          type="number"
                          value={projectForm.order}
                          onChange={(e) =>
                            setProjectForm((prev) => ({ ...prev, order: Number(e.target.value || 0) }))
                          }
                        />
                      </div>
                    </div>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Summary</Label>
                        <Textarea
                          rows={4}
                          value={projectForm.summary}
                          onChange={(e) => setProjectForm((prev) => ({ ...prev, summary: e.target.value }))}
                          placeholder="Short summary for the project card."
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Highlights (one per line)</Label>
                        <Textarea
                          rows={4}
                          value={projectForm.highlights}
                          onChange={(e) => setProjectForm((prev) => ({ ...prev, highlights: e.target.value }))}
                          placeholder="Key outcome\nResult or metric"
                        />
                      </div>
                    </div>
                    <div className="grid md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Published</Label>
                        <div className="flex h-10 items-center justify-between rounded-lg border border-border/60 px-3">
                          <span className="text-sm text-muted-foreground">Visible on site</span>
                          <Switch
                            checked={projectForm.published}
                            onCheckedChange={(checked) =>
                              setProjectForm((prev) => ({ ...prev, published: checked }))
                            }
                          />
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                      <Button type="submit" className="sm:w-auto" disabled={projectSaving}>
                        {projectSaving ? "Saving..." : editingProjectId ? "Update project" : "Create project"}
                      </Button>
                      {editingProjectId && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setEditingProjectId(null);
                            setProjectForm({ ...emptyProject });
                          }}
                        >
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
                  <Button variant="outline" size="sm" onClick={fetchProjects} disabled={projectsLoading}>
                    {projectsLoading ? "Refreshing..." : "Refresh"}
                  </Button>
                </CardHeader>
                <CardContent>
                  {projectsLoading ? (
                    <p className="text-muted-foreground">Loading...</p>
                  ) : projects.length === 0 ? (
                    <p className="text-muted-foreground">No projects yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {projects.map((project) => (
                        <div
                          key={project.id}
                          className="rounded-lg border border-border/70 bg-background/60 p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
                        >
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-semibold text-foreground">{project.title}</p>
                              <Badge variant={project.published ? "default" : "secondary"}>
                                {project.published ? "Published" : "Hidden"}
                              </Badge>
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
                            <Button variant="outline" size="sm" onClick={() => handleProjectEdit(project)}>
                              Edit
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              onClick={() => setPendingDeleteProject(project)}
                            >
                              Delete
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          )}

          {activeView === "landing" && <LandingEditor />}

          {activeView === "contacts" && (
            <Card className="border-border bg-card admin-surface">
              <CardHeader className="flex flex-row items-center justify-between">
                <div className="space-y-1">
                  <CardTitle className="font-display text-xl">Contacts</CardTitle>
                  <p className="text-sm text-muted-foreground">Messages submitted from the contact form.</p>
                </div>
                <Button variant="outline" size="sm" onClick={fetchContacts} disabled={contactsLoading}>
                  {contactsLoading ? "Refreshing..." : "Refresh"}
                </Button>
              </CardHeader>
              <CardContent>
                {contactsLoading ? (
                  <p className="text-muted-foreground">Loading...</p>
                ) : contacts.length === 0 ? (
                  <p className="text-muted-foreground">No messages yet.</p>
                ) : (
                  <div className="space-y-3">
                    {contacts.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-lg border border-border/70 bg-background/60 p-4 flex flex-col md:flex-row md:items-start md:justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-semibold text-foreground">{c.name}</p>
                            <Badge variant="outline">{c.email}</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {new Date(c.createdAt).toLocaleString("en-US")}
                          </p>
                          <p className="text-sm leading-relaxed text-foreground/90 whitespace-pre-wrap">{c.message}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={async () => {
                              try {
                                await apiFetch(`/admin/contact/${c.id}`, { method: "DELETE" });
                                setContacts((prev) => prev.filter((x) => x.id !== c.id));
                                toast({ title: "Deleted contact" });
                              } catch (err: unknown) {
                                toast({ title: "Delete failed", description: getErrorMessage(err), variant: "destructive" });
                              }
                            }}
                          >
                            Delete
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

        </div>
      </div>
    </div>

    <Dialog open={!!pendingDeletePost} onOpenChange={(open) => !open && setPendingDeletePost(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete post?</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Are you sure you want to delete "{pendingDeletePost?.title}"? This action cannot be undone.
        </p>
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={() => setPendingDeletePost(null)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={async () => {
              if (pendingDeletePost) {
                await handleDelete(pendingDeletePost.id);
                setPendingDeletePost(null);
              }
            }}
          >
            Delete
          </Button>
        </div>
      </DialogContent>
    </Dialog>

    <Dialog open={!!pendingDeleteProject} onOpenChange={(open) => !open && setPendingDeleteProject(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete project?</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Are you sure you want to delete "{pendingDeleteProject?.title}"? This action cannot be undone.
        </p>
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={() => setPendingDeleteProject(null)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={async () => {
              if (pendingDeleteProject) {
                await handleProjectDelete(pendingDeleteProject.id);
                setPendingDeleteProject(null);
              }
            }}
          >
            Delete
          </Button>
        </div>
      </DialogContent>
    </Dialog>

    <Dialog open={!!pendingDeleteMedia} onOpenChange={(open) => !open && setPendingDeleteMedia(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete image?</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {pendingDeleteMedia?.label || "This image"} will be permanently removed.
        </p>
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={() => setPendingDeleteMedia(null)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={async () => {
              if (!pendingDeleteMedia) return;
              try {
                await apiFetch(`/admin/upload/${pendingDeleteMedia.id}`, { method: "DELETE" });
                setMedia((prev) => prev.filter((m) => m.id !== pendingDeleteMedia.id));
                toast({ title: "Image deleted" });
              } catch (err: unknown) {
                toast({
                  title: "Delete failed",
                  description: getErrorMessage(err),
                  variant: "destructive",
                });
              } finally {
                setPendingDeleteMedia(null);
              }
            }}
          >
            Delete
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
};

export default AdminDashboard;
