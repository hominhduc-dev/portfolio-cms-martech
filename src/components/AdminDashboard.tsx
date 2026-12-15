"use client";
import LandingEditor, {storageKey} from "./LandingEditor";
import MediaLibraryPanel, { type MediaItem } from "./MediaLibraryPanel";
import NovelEditor from "./NovelEditor";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Briefcase,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageLucide,
  ImagePlus,
  LayoutTemplate,
  LogOut,
  Mail,
  PanelRightClose,
  PanelRightOpen,
  PenSquare,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Switch } from "@/components/ui/switch";
import { apiFetch, isUnauthorized, PREVIEW_DRAFT_STORAGE_KEY } from "@/lib/api";
import { getSession, logout } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { ThemeToggle } from "@/components/ThemeToggle";
import type { EditorInstance, JSONContent } from "novel";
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

type AdminView = "create" | "manage" | "projects" | "landing" | "media" | "contacts";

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

const hasRichContent = (doc?: JSONContent | null): boolean => {
  if (!doc) return false;
  if (doc.type === "image" || doc.type === "youtube") return true;
  if (typeof doc.text === "string" && doc.text.trim().length > 0) return true;
  return Array.isArray(doc.content) && doc.content.some((c) => hasRichContent(c));
};

const serializePostForm = (value: typeof emptyPost) =>
  JSON.stringify({
    ...value,
    body: hasRichContent(value.body) ? value.body : null,
  });

const slugifyTitle = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");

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
  const [lastSavedAt, setLastSavedAt] = useState<string>("");
  const [lastDraftSavedAt, setLastDraftSavedAt] = useState<string>("");
  const [novelEditorKey, setNovelEditorKey] = useState(0);
  const [editorWordCount, setEditorWordCount] = useState({ words: 0, chars: 0 });
  const [showPostSidebar, setShowPostSidebar] = useState(true);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [tagDraftInput, setTagDraftInput] = useState("");
  const [coverDragActive, setCoverDragActive] = useState(false);
  const [togglingPostId, setTogglingPostId] = useState<number | null>(null);
  const [projectSaving, setProjectSaving] = useState(false);
  const novelEditorRef = useRef<EditorInstance | null>(null);
  const titleTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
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
  const [mediaFetched, setMediaFetched] = useState(false);
  const [label, setLabel] = useState("");
  const [activeView, setActiveView] = useState<AdminView>("manage");
  const [postSnapshot, setPostSnapshot] = useState<string>(() => serializePostForm(emptyPost));
  const [projectSnapshot, setProjectSnapshot] = useState<string>(() => JSON.stringify(emptyProject));
  const [landingDirty, setLandingDirty] = useState(false);
  const [pendingNavAction, setPendingNavAction] = useState<(() => void) | null>(null);
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [mediaPickerCallback, setMediaPickerCallback] = useState<((item: MediaItem) => void) | null>(null);
  const [pendingDeletePost, setPendingDeletePost] = useState<{ id: number; title: string; slug?: string } | null>(null);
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
  const shortcutSaveRef = useRef<() => void>(() => {});

  const [sessionReady, setSessionReady] = useState(false);
  const draftKey = editingId ? `draft_edit_${editingId}` : "draft_new";
  const emptyDoc: JSONContent = { type: "doc", content: [{ type: "paragraph", content: [] }] };

  const nodeText = (node?: JSONContent): string => {
    if (!node) return "";
    if (typeof node.text === "string") return node.text;
    if (Array.isArray(node.content)) return node.content.map((child) => nodeText(child)).join("");
    return "";
  };

  const normalizeComparable = (value?: string | null) =>
    (value || "").replace(/\s+/g, " ").trim().toLowerCase();

  const extractBodyForEditor = (
    doc: JSONContent,
    title?: string | null,
    excerpt?: string | null,
  ): JSONContent => {
    const blocks = Array.isArray(doc.content) ? [...doc.content] : [];
    const normTitle = normalizeComparable(title);
    const normExcerpt = normalizeComparable(excerpt);
    let titleMatched = false;
    let excerptChecked = false;
    const cleaned: JSONContent[] = [];

    for (const block of blocks) {
      const text = normalizeComparable(nodeText(block));
      if (text.length > 0) {
        if (!titleMatched && normTitle && text === normTitle && cleaned.length === 0) {
          titleMatched = true;
          continue;
        }
        if (titleMatched && !excerptChecked) {
          excerptChecked = true;
          if (normExcerpt && text === normExcerpt) {
            continue;
          }
        }
      }
      cleaned.push(block);
    }

    return cleaned.length > 0 ? { type: "doc", content: cleaned } : emptyDoc;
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
    const next: ProjectFormState = {
      title: project.title,
      summary: project.summary,
      year: project.year,
      role: project.role,
      tags: project.tags.join(", "),
      highlights: project.highlights.join("\n"),
      link: project.link || "",
      order: project.order ?? 0,
      published: project.published ?? true,
    };
    setProjectForm(next);
    setProjectSnapshot(JSON.stringify(next));
  };

  const revalidateSite = useCallback(
    async (targets: ("home" | "blog" | "projects" | "sitemap")[], slug?: string) => {
      try {
        await apiFetch("/admin/revalidate", {
          method: "POST",
          body: JSON.stringify({ targets, slug }),
        });
      } catch {
        // Non-blocking: backend save already succeeded
      }
    },
    [],
  );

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
      // A 401 already sent the browser to the login page (see apiFetch).
      if (!isUnauthorized(err)) {
        toast({ title: "Failed to load posts", description: getErrorMessage(err), variant: "destructive" });
      }
    } finally {
      setLoading(false);
    }
  }, [toast, search, statusFilter, tagFilter, meta.page, meta.pageSize]);

  const fetchMedia = useCallback(async () => {
    setMediaLoading(true);
    try {
      const res = await apiFetch<{ data: MediaItem[] }>("/admin/upload");
      setMedia(res.data);
      setMediaFetched(true);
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
    let cancelled = false;
    // A missing or expired session redirects to the login page inside apiFetch.
    getSession()
      .then(() => {
        if (!cancelled) setSessionReady(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!sessionReady) return;
    fetchPosts();
    setEditorReady(true);
  }, [sessionReady, fetchPosts]);

  useEffect(() => {
    if (activeView === "projects" && !projectsFetched && !projectsLoading) {
      fetchProjects();
    }
    if (activeView === "media" && !mediaFetched && !mediaLoading) {
      fetchMedia();
    }
    if (activeView === "contacts" && !contactsFetched && !contactsLoading) {
      fetchContacts();
    }
  }, [
    activeView,
    projectsFetched,
    projectsLoading,
    fetchProjects,
    mediaFetched,
    mediaLoading,
    fetchMedia,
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
        setNovelEditorKey((k) => k + 1);
      } catch {
        // ignore
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  useEffect(() => {
    localStorage.setItem(draftKey, JSON.stringify(form));
    if (serializePostForm(form) !== postSnapshot) {
      setLastDraftSavedAt(
        new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
      );
    }
  }, [form, draftKey, postSnapshot]);

  useEffect(() => {
    const el = titleTextareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [form.title, activeView]);

  const submitPost = async (overrideStatus?: PostStatus) => {
    setSaving(true);
    try {
      const title = form.title.trim();
      const bodyJson = toJsonContent(form.body);
      const targetStatus = overrideStatus ?? form.status;

      if (!title) {
        toast({ title: "Title is required", description: "Please enter a post title.", variant: "destructive" });
        setSaving(false);
        return;
      }

      if (!hasRichContent(bodyJson)) {
        toast({ title: "Content is required", description: "Write some content in the editor before saving.", variant: "destructive" });
        setSaving(false);
        return;
      }

      const payload = {
        title,
        slug: form.slug.trim() || undefined,
        excerpt: form.excerpt.trim(),
        body: JSON.stringify(bodyJson),
        tags: form.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        status: targetStatus,
        heroImageUrl: form.heroImageUrl.trim() || undefined,
        heroImagePath: form.heroImagePath || undefined,
        featured: form.featured,
        // publishedAt is set by the server the first time a post is published;
        // sending "now" on every save would bump old posts back to the top.
      };

      const nowTime = new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

      if (editingId) {
        const updated = await apiFetch<Post>(`/admin/posts/${editingId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast({ title: targetStatus === "PUBLISHED" ? "Post published & updated" : "Draft saved" });
        const nextForm = {
          title: updated.title,
          slug: updated.slug,
          excerpt: updated.excerpt || "",
          body: extractBodyForEditor(toJsonContent(updated.body), updated.title, updated.excerpt),
          tags: updated.tags.join(", "),
          status: updated.status,
          heroImageUrl: updated.heroImageUrl || "",
          heroImagePath: updated.heroImagePath || "",
          featured: updated.featured,
        };
        setForm(nextForm);
        setPostSnapshot(serializePostForm(nextForm));
        setLastSavedAt(nowTime);
        setSlugManuallyEdited(true);
        localStorage.removeItem(draftKey);
        void revalidateSite(["home", "blog", "sitemap"], updated.slug);
      } else {
        const created = await apiFetch<Post>("/admin/posts", { method: "POST", body: JSON.stringify(payload) });
        toast({ title: targetStatus === "PUBLISHED" ? "Post published" : "Draft created" });
        localStorage.removeItem(draftKey);
        setEditingId(created.id);
        const nextForm = {
          title: created.title,
          slug: created.slug,
          excerpt: created.excerpt || "",
          body: extractBodyForEditor(toJsonContent(created.body), created.title, created.excerpt),
          tags: created.tags.join(", "),
          status: created.status,
          heroImageUrl: created.heroImageUrl || "",
          heroImagePath: created.heroImagePath || "",
          featured: created.featured,
        };
        setForm(nextForm);
        setPostSnapshot(serializePostForm(nextForm));
        setLastSavedAt(nowTime);
        setSlugManuallyEdited(true);
        setMeta((prev) => ({ ...prev, page: 1 }));
        void revalidateSite(["home", "blog", "sitemap"], created.slug);
      }
      fetchPosts();
    } catch (err: unknown) {
      toast({ title: "Save failed", description: getErrorMessage(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitPost();
  };

  const handleEdit = (post: Post) => {
    const applyEdit = () => {
      const nextForm = {
        title: post.title,
        slug: post.slug,
        excerpt: post.excerpt || "",
        body: extractBodyForEditor(toJsonContent(post.body), post.title, post.excerpt),
        tags: post.tags.join(", "),
        status: post.status,
        heroImageUrl: post.heroImageUrl || "",
        heroImagePath: post.heroImagePath || "",
        featured: post.featured,
      };
      setActiveView("create");
      setEditingId(post.id);
      setForm(nextForm);
      setPostSnapshot(serializePostForm(nextForm));
      setSlugManuallyEdited(true);
      setLastSavedAt("");
      setNovelEditorKey((k) => k + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    guardNavigation(applyEdit);
  };

  const handleDelete = async (id: number, slug?: string) => {
    try {
      await apiFetch(`/admin/posts/${id}`, { method: "DELETE" });
      toast({ title: "Post deleted" });
      void revalidateSite(["home", "blog", "sitemap"], slug);
      fetchPosts();
    } catch (err: unknown) {
      toast({ title: "Delete failed", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  const handleTogglePostStatus = async (post: Post) => {
    const nextStatus: PostStatus = post.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED";
    setTogglingPostId(post.id);
    try {
      const updated = await apiFetch<Post>(`/admin/posts/${post.id}`, {
        method: "PUT",
        body: JSON.stringify({ status: nextStatus }),
      });
      setPosts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      if (editingId === updated.id) {
        setForm((prev) => {
          const nextForm = { ...prev, status: updated.status };
          setPostSnapshot(serializePostForm(nextForm));
          return nextForm;
        });
      }
      toast({ title: updated.status === "PUBLISHED" ? "Post published" : "Moved to draft" });
      void revalidateSite(["home", "blog", "sitemap"], updated.slug);
    } catch (err: unknown) {
      toast({ title: "Status update failed", description: getErrorMessage(err), variant: "destructive" });
    } finally {
      setTogglingPostId(null);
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

  const submitProject = async () => {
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
      void revalidateSite(["projects", "sitemap"]);
      fetchProjects();
    } catch (err: unknown) {
      toast({ title: "Save failed", description: getErrorMessage(err), variant: "destructive" });
    } finally {
      setProjectSaving(false);
    }
  };

  const saveProject = async (event: React.FormEvent) => {
    event.preventDefault();
    await submitProject();
  };

  const handleProjectEdit = (project: ProjectItem) => {
    guardNavigation(() => {
      setActiveView("projects");
      setEditingProjectId(project.id);
      setProjectFormFromItem(project);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  };

  const handleProjectDelete = async (projectId: number) => {
    try {
      await apiFetch(`/admin/projects/${projectId}`, { method: "DELETE" });
      setProjects((prev) => prev.filter((item) => item.id !== projectId));
      void revalidateSite(["projects", "sitemap"]);
      toast({ title: "Project deleted" });
    } catch (err: unknown) {
      toast({ title: "Delete failed", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  const isPostDirty = useMemo(() => serializePostForm(form) !== postSnapshot, [form, postSnapshot]);
  const isProjectDirty = useMemo(
    () => JSON.stringify(projectForm) !== projectSnapshot,
    [projectForm, projectSnapshot],
  );
  const currentViewDirty =
    activeView === "create"
      ? isPostDirty
      : activeView === "projects"
        ? isProjectDirty
        : activeView === "landing"
          ? landingDirty
          : false;
  const hasAnyUnsaved = isPostDirty || isProjectDirty || landingDirty;

  function guardNavigation(action: () => void) {
    if (currentViewDirty) {
      setPendingNavAction(() => action);
      return;
    }
    action();
  }

  const openMediaPicker = useCallback(
    (onSelect: (item: MediaItem) => void) => {
      setMediaPickerCallback(() => onSelect);
      setMediaPickerOpen(true);
      void fetchMedia();
    },
    [fetchMedia],
  );

  const openFullPostPreview = () => {
    const bodyJson = toJsonContent(form.body);
    localStorage.setItem(
      PREVIEW_DRAFT_STORAGE_KEY,
      JSON.stringify({
        id: editingId,
        title: form.title.trim() || "Untitled draft",
        slug: form.slug.trim() || slugifyTitle(form.title) || "draft-preview",
        excerpt: form.excerpt.trim(),
        body: JSON.stringify(bodyJson),
        tags: form.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        heroImageUrl: form.heroImageUrl || "",
        featured: form.featured,
        status: form.status,
      }),
    );
    window.open("/admin/preview/draft", "_blank", "noopener,noreferrer");
  };

  useEffect(() => {
    if (!hasAnyUnsaved) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasAnyUnsaved]);

  shortcutSaveRef.current = () => {
    if (activeView === "create" && !saving) {
      void submitPost();
    } else if (activeView === "projects" && !projectSaving) {
      void submitProject();
    }
  };

  useEffect(() => {
    if (activeView !== "create" && activeView !== "projects") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        shortcutSaveRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeView]);

  const displayedTags = useMemo(() => {
    const all = new Set<string>();
    posts.forEach((p) => p.tags.forEach((t) => all.add(t)));
    return Array.from(all);
  }, [posts]);

  const handleLogout = async () => {
    sessionStorage.removeItem(storageKey);
    await logout();
    router.push("/admin/login");
  };

  const totalPages = Math.max(1, Math.ceil(meta.total / meta.pageSize));

  const parsedTags = useMemo(
    () =>
      form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    [form.tags],
  );

  const addPostTag = (raw: string) => {
    const clean = raw.trim().replace(/,+$/, "");
    if (!clean) return;
    if (parsedTags.some((t) => t.toLowerCase() === clean.toLowerCase())) return;
    setForm((prev) => ({ ...prev, tags: [...parsedTags, clean].join(", ") }));
  };

  const removePostTag = (tagToRemove: string) => {
    setForm((prev) => ({
      ...prev,
      tags: parsedTags.filter((t) => t !== tagToRemove).join(", "),
    }));
  };

  const resolvedSlug = form.slug.trim() || slugifyTitle(form.title) || "post-slug";
  const metaTitleCount = form.title.trim().length;
  const metaDescCount = form.excerpt.trim().length;

  const handleWordCountChange = useCallback((counts: { words: number; chars: number }) => {
    setEditorWordCount((prev) =>
      prev.words === counts.words && prev.chars === counts.chars ? prev : counts,
    );
  }, []);

  const publishedOnPage = useMemo(
    () => posts.filter((p) => p.status === "PUBLISHED").length,
    [posts],
  );
  const draftsOnPage = useMemo(
    () => posts.filter((p) => p.status === "DRAFT").length,
    [posts],
  );

  const openNewPostEditor = () => {
    guardNavigation(() => {
      localStorage.removeItem("draft_new");
      setEditingId(null);
      setForm({ ...emptyPost });
      setPostSnapshot(serializePostForm(emptyPost));
      setSlugManuallyEdited(false);
      setLastSavedAt("");
      setNovelEditorKey((k) => k + 1);
      setActiveView("create");
    });
  };

  const navItems: {
    id: Exclude<AdminView, "create">;
    label: string;
    icon: typeof FileText;
    dirty?: boolean;
    count?: number;
  }[] = [
    { id: "manage", label: "Posts", icon: FileText, count: meta.total },
    { id: "projects", label: "Projects", icon: Briefcase, dirty: isProjectDirty, count: projectsFetched ? projects.length : undefined },
    { id: "landing", label: "Landing studio", icon: LayoutTemplate, dirty: landingDirty },
    { id: "media", label: "Media library", icon: ImageLucide, count: mediaFetched ? media.length : undefined },
    { id: "contacts", label: "Contacts", icon: Mail, count: contactsFetched ? contacts.length : undefined },
  ];

  const activeNavItem = navItems.find((item) => item.id === activeView);

  return (
    <>
    <div className="min-h-screen bg-gradient-subtle text-foreground admin-shell">
      {activeView === "create" ? (
        <div className="w-full">
            <form onSubmit={handleSubmit} className="min-h-screen">
              {/* 1. Single Unified Top Header Bar */}
              <div className="sticky top-0 z-40 border-b border-border/60 bg-background/95 backdrop-blur px-4 sm:px-6 py-3">
                <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => guardNavigation(() => setActiveView("manage"))}
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Posts
                    </Button>
                    <span className="h-4 w-px bg-border hidden sm:inline-block" />
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Badge variant={form.status === "PUBLISHED" ? "default" : "secondary"}>
                        {form.status === "PUBLISHED" ? "Published" : "Draft"}
                      </Badge>
                      <span>
                        {saving
                          ? "Saving..."
                          : isPostDirty
                            ? lastDraftSavedAt
                              ? `Unsaved · Draft cached at ${lastDraftSavedAt}`
                              : "Unsaved changes"
                            : lastSavedAt
                              ? `Saved at ${lastSavedAt}`
                              : "Up to date"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={saving}
                      onClick={() => void submitPost("DRAFT")}
                    >
                      Save Draft
                    </Button>
                    <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={openFullPostPreview}>
                      <Eye className="h-3.5 w-3.5" />
                      Preview
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={saving}
                      onClick={() => void submitPost("PUBLISHED")}
                    >
                      {saving ? "Publishing..." : editingId && form.status === "PUBLISHED" ? "Update" : "Publish"}
                    </Button>
                    <ThemeToggle />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title={showPostSidebar ? "Hide settings sidebar" : "Show settings sidebar"}
                      aria-label={showPostSidebar ? "Hide settings sidebar" : "Show settings sidebar"}
                      onClick={() => setShowPostSidebar((v) => !v)}
                    >
                      {showPostSidebar ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
                <div
                  className={
                    showPostSidebar
                      ? "grid gap-6 xl:grid-cols-[minmax(0,1fr)_330px] items-start"
                      : "block"
                  }
                >
                {/* 2. Main Canvas (70% - 75%) */}
                <Card className="relative border-border bg-card admin-surface">
                  <div className="flex items-center justify-end gap-2 px-6 pt-4 text-xs">
                    <span className="rounded-lg bg-muted px-2.5 py-1 text-muted-foreground">
                      {saving ? "Saving..." : isPostDirty ? "Unsaved" : "Saved"}
                    </span>
                    <span className="rounded-lg bg-muted px-2.5 py-1 text-muted-foreground">
                      {editorWordCount.words} {editorWordCount.words === 1 ? "Word" : "Words"}
                    </span>
                  </div>
                  <CardContent className="px-8 sm:px-14 pb-12 pt-4">
                    <div className="mx-auto w-full max-w-[700px] space-y-6">
                      {/* Cover Image Dropzone */}
                      <input
                        ref={coverInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void handleUpload(file);
                          e.target.value = "";
                        }}
                      />

                      {form.heroImageUrl ? (
                        <div className="relative group rounded-2xl overflow-hidden border border-border/70 bg-muted/30">
                          <img
                            src={form.heroImageUrl}
                            alt={form.title || "Post cover"}
                            className="w-full aspect-video max-h-80 object-cover"
                          />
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
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              className="h-8 text-xs shadow-sm"
                              onClick={() =>
                                openMediaPicker((item) =>
                                  setForm((prev) => ({
                                    ...prev,
                                    heroImageUrl: item.url,
                                    heroImagePath: item.path || "",
                                  })),
                                )
                              }
                            >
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
                            if (file && file.type.startsWith("image/")) {
                              void handleUpload(file);
                            }
                          }}
                          className={`rounded-2xl border-2 border-dashed px-6 py-7 text-center transition-colors ${
                            coverDragActive
                              ? "border-primary bg-primary/5"
                              : "border-border/70 bg-background/40 hover:border-primary/40"
                          }`}
                        >
                          <div className="flex flex-col items-center gap-2">
                            <ImagePlus className="h-6 w-6 text-muted-foreground" />
                            <p className="text-sm font-medium text-foreground">
                              Add cover image (drag & drop or upload)
                            </p>
                            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => coverInputRef.current?.click()}
                              >
                                + Add cover image
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  openMediaPicker((item) =>
                                    setForm((prev) => ({
                                      ...prev,
                                      heroImageUrl: item.url,
                                      heroImagePath: item.path || "",
                                    })),
                                  )
                                }
                              >
                                Choose from Media Library
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Large Auto-Expanding H1 Title */}
                      <div className="space-y-1">
                        <textarea
                          ref={titleTextareaRef}
                          rows={1}
                          value={form.title}
                          placeholder="Post title..."
                          aria-label="Post title"
                          onChange={(e) => {
                            const nextTitle = e.target.value;
                            setForm((prev) => ({
                              ...prev,
                              title: nextTitle,
                              slug: !editingId && !slugManuallyEdited ? slugifyTitle(nextTitle) : prev.slug,
                            }));
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              novelEditorRef.current?.commands.focus("start");
                            }
                          }}
                          className="w-full resize-none overflow-hidden border-0 bg-transparent p-0 font-display text-3xl sm:text-4xl font-bold leading-tight tracking-tight text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-0"
                        />
                      </div>

                      {/* Novel WYSIWYG + Slash Command + Bubble Menu */}
                      {editorReady ? (
                        <NovelEditor
                          key={`novel-${editingId ?? "new"}-${novelEditorKey}`}
                          initialContent={form.body || emptyDoc}
                          onChange={(json) => setForm((prev) => ({ ...prev, body: json }))}
                          onEditorReady={(ed) => {
                            novelEditorRef.current = ed;
                          }}
                          onWordCountChange={handleWordCountChange}
                          onImageUpload={async (file) => {
                            const formData = new FormData();
                            formData.append("file", file);
                            const res = await apiFetch<{ url: string }>("/admin/upload", {
                              method: "POST",
                              body: formData,
                            });
                            void fetchMedia();
                            return res.url;
                          }}
                          onOpenMediaLibrary={(onSelect) =>
                            openMediaPicker((item) => onSelect(item.url, item.label || ""))
                          }
                        />
                      ) : (
                        <div className="p-4 text-sm text-muted-foreground">Loading Novel editor...</div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* 3. Settings & SEO Sidebar (25% - 30%, Collapsible) */}
                {showPostSidebar && (
                  <aside className="space-y-4 xl:sticky xl:top-20">
                    <Card className="border-border bg-card admin-surface">
                      <CardHeader className="pb-3">
                        <CardTitle className="font-display text-sm uppercase tracking-wider text-muted-foreground">
                          Post Settings
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <Label htmlFor="post-slug">Slug (URL)</Label>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-6 px-2 text-xs gap-1"
                              disabled={!form.title.trim()}
                              onClick={() => {
                                setSlugManuallyEdited(false);
                                setForm((prev) => ({
                                  ...prev,
                                  slug: slugifyTitle(prev.title),
                                }));
                              }}
                            >
                              <Sparkles className="h-3 w-3" />
                              Auto
                            </Button>
                          </div>
                          <Input
                            id="post-slug"
                            value={form.slug}
                            onChange={(e) => {
                              setSlugManuallyEdited(true);
                              setForm({ ...form, slug: e.target.value });
                            }}
                            placeholder={slugifyTitle(form.title) || "toi-uu-seo-blog"}
                          />
                          <p className="text-[11px] text-muted-foreground truncate">/blog/{resolvedSlug}</p>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="post-tag-input">Category & Tags</Label>
                          {parsedTags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {parsedTags.map((tag) => (
                                <Badge key={tag} variant="secondary" className="gap-1 pr-1">
                                  <span>{tag}</span>
                                  <button
                                    type="button"
                                    aria-label={`Remove ${tag}`}
                                    onClick={() => removePostTag(tag)}
                                    className="rounded-full p-0.5 hover:bg-muted"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                </Badge>
                              ))}
                            </div>
                          )}
                          <div className="flex gap-1.5">
                            <Input
                              id="post-tag-input"
                              value={tagDraftInput}
                              placeholder="Type tag + Enter..."
                              onChange={(e) => setTagDraftInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === ",") {
                                  e.preventDefault();
                                  addPostTag(tagDraftInput);
                                  setTagDraftInput("");
                                }
                              }}
                            />
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                addPostTag(tagDraftInput);
                                setTagDraftInput("");
                              }}
                            >
                              Add
                            </Button>
                          </div>
                          {displayedTags.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {displayedTags
                                .filter((t) => !parsedTags.some((p) => p.toLowerCase() === t.toLowerCase()))
                                .slice(0, 6)
                                .map((tag) => (
                                  <button
                                    key={tag}
                                    type="button"
                                    onClick={() => addPostTag(tag)}
                                    className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground hover:text-foreground"
                                  >
                                    + {tag}
                                  </button>
                                ))}
                            </div>
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="post-excerpt">Excerpt (short summary)</Label>
                          <Textarea
                            id="post-excerpt"
                            rows={3}
                            value={form.excerpt}
                            onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                            placeholder="2-3 sentence summary shown on blog cards..."
                          />
                        </div>

                        <div className="flex h-10 items-center justify-between rounded-lg border border-border/60 px-3">
                          <span className="text-sm text-muted-foreground">Featured (pin on top)</span>
                          <Switch
                            checked={form.featured}
                            onCheckedChange={(checked) => setForm((prev) => ({ ...prev, featured: checked }))}
                          />
                        </div>

                        <div className="space-y-1.5">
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
                      </CardContent>
                    </Card>

                    {/* SEO Optimization Box + Google Snippet Preview */}
                    <Card className="border-border bg-card admin-surface">
                      <CardHeader className="pb-3">
                        <CardTitle className="font-display text-sm uppercase tracking-wider text-muted-foreground">
                          SEO Optimization
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <Label htmlFor="seo-title">Meta Title</Label>
                            <span
                              className={
                                metaTitleCount > 60
                                  ? "text-destructive font-medium"
                                  : metaTitleCount >= 35
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-muted-foreground"
                              }
                            >
                              {metaTitleCount}/60
                            </span>
                          </div>
                          <Input
                            id="seo-title"
                            value={form.title}
                            onChange={(e) => {
                              const nextTitle = e.target.value;
                              setForm((prev) => ({
                                ...prev,
                                title: nextTitle,
                                slug: !editingId && !slugManuallyEdited ? slugifyTitle(nextTitle) : prev.slug,
                              }));
                            }}
                            placeholder="SEO title (synced with post title)"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <Label htmlFor="seo-desc">Meta Description</Label>
                            <span
                              className={
                                metaDescCount > 160
                                  ? "text-destructive font-medium"
                                  : metaDescCount >= 110
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-muted-foreground"
                              }
                            >
                              {metaDescCount}/160
                            </span>
                          </div>
                          <Textarea
                            id="seo-desc"
                            rows={3}
                            value={form.excerpt}
                            onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                            placeholder="Meta description for search engines..."
                          />
                        </div>

                        <div className="rounded-xl border border-border/70 bg-background/80 p-3 space-y-1">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                            Google Snippet Preview
                          </p>
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 truncate">
                            hohoangnhan.cv › blog › {resolvedSlug}
                          </p>
                          <p className="text-sm font-medium text-blue-600 dark:text-blue-400 leading-snug line-clamp-1">
                            {form.title.trim() || "Your post title appears here"} | Nhan Ho
                          </p>
                          <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                            {form.excerpt.trim() ||
                              "Write a concise excerpt to preview how this article looks on Google search results."}
                          </p>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="cover-url-input">Cover Image URL</Label>
                          <Input
                            id="cover-url-input"
                            value={form.heroImageUrl}
                            onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
                            placeholder="https://..."
                          />
                        </div>

                        {editingId && (
                          <div className="pt-2 border-t border-border/60 flex flex-col gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                guardNavigation(() => {
                                  localStorage.removeItem(draftKey);
                                  setEditingId(null);
                                  setForm({ ...emptyPost });
                                  setPostSnapshot(serializePostForm(emptyPost));
                                  setSlugManuallyEdited(false);
                                  setLastSavedAt("");
                                  setNovelEditorKey((k) => k + 1);
                                })
                              }
                            >
                              Cancel edit
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              className="gap-1.5"
                              onClick={() =>
                                setPendingDeletePost({ id: editingId, title: form.title || "this post", slug: form.slug })
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete post
                            </Button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </aside>
                )}
              </div>
              </div>
            </form>
        </div>
      ) : (
        <SidebarProvider defaultOpen={true}>
          <Sidebar collapsible="icon" className="border-r border-sidebar-border/80">
            <SidebarHeader className="border-b border-sidebar-border/60 px-3 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/nh-icon.svg"
                  alt=""
                  className="h-8 w-8 shrink-0 rounded-lg border border-sidebar-border/60"
                />
                <div className="min-w-0 group-data-[collapsible=icon]:hidden">
                  <p className="font-display text-sm font-bold leading-tight truncate">Content Studio</p>
                  <p className="text-[11px] text-muted-foreground truncate">hohoangnhan.cv</p>
                </div>
              </div>
            </SidebarHeader>

            <SidebarContent>
              <SidebarGroup className="pt-3 pb-1">
                <SidebarGroupContent>
                  <SidebarMenu>
                    <SidebarMenuItem>
                      <SidebarMenuButton
                        type="button"
                        tooltip="New post"
                        onClick={openNewPostEditor}
                        className="h-9 justify-center bg-primary text-primary-foreground font-medium shadow-sm hover:bg-primary/90 hover:text-primary-foreground active:bg-primary/90 active:text-primary-foreground"
                      >
                        <PenSquare className="h-4 w-4 shrink-0" />
                        <span>New post</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>

              <SidebarGroup>
                <SidebarGroupLabel>Workspace</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {navItems.map((item) => {
                      const Icon = item.icon;
                      const active = activeView === item.id;
                      return (
                        <SidebarMenuItem key={item.id}>
                          <SidebarMenuButton
                            type="button"
                            isActive={active}
                            tooltip={item.label}
                            onClick={() => guardNavigation(() => setActiveView(item.id))}
                            className={
                              active
                                ? "data-[active=true]:bg-primary/10 data-[active=true]:text-primary data-[active=true]:font-semibold"
                                : undefined
                            }
                          >
                            <Icon />
                            <span>{item.label}</span>
                          </SidebarMenuButton>
                          {typeof item.count === "number" ? (
                            <SidebarMenuBadge className="gap-1">
                              {item.dirty && (
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-label="Unsaved changes" />
                              )}
                              {item.count}
                            </SidebarMenuBadge>
                          ) : item.dirty ? (
                            <SidebarMenuBadge>
                              <span className="h-2 w-2 rounded-full bg-amber-500" aria-label="Unsaved changes" />
                            </SidebarMenuBadge>
                          ) : null}
                        </SidebarMenuItem>
                      );
                    })}

                    {isPostDirty && (
                      <SidebarMenuItem className="mt-2">
                        <SidebarMenuButton
                          type="button"
                          tooltip="Resume unsaved post"
                          onClick={() => setActiveView("create")}
                          className="border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 hover:bg-amber-500/15"
                        >
                          <Sparkles />
                          <span>Resume draft</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    )}
                  </SidebarMenu>
                </SidebarGroupContent>
              </SidebarGroup>
            </SidebarContent>

            <SidebarFooter className="border-t border-sidebar-border/60 p-2">
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    type="button"
                    tooltip="Live site"
                    onClick={() => guardNavigation(() => router.push("/"))}
                  >
                    <ExternalLink />
                    <span>Live site</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    type="button"
                    tooltip="Log out"
                    onClick={() => guardNavigation(handleLogout)}
                    className="text-destructive hover:text-destructive hover:bg-destructive/10"
                  >
                    <LogOut />
                    <span>Log out</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarFooter>
            <SidebarRail />
          </Sidebar>

          <SidebarInset className="bg-gradient-subtle min-w-0">
            <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border/60 bg-background/90 backdrop-blur px-4 sm:px-6">
              <div className="flex items-center gap-2.5 min-w-0">
                <SidebarTrigger className="-ml-1" />
                <Separator orientation="vertical" className="h-4" />
                <span className="font-display text-sm sm:text-base font-semibold truncate">
                  {activeNavItem?.label ?? "Content Studio"}
                </span>
                {hasAnyUnsaved && (
                  <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                    Unsaved · Ctrl+S
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button size="sm" className="h-8 gap-1.5 sm:hidden" onClick={openNewPostEditor}>
                  <PenSquare className="h-3.5 w-3.5" />
                  New
                </Button>
                <ThemeToggle />
              </div>
            </header>

            <div className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-6 grid gap-6 items-start">
          {activeView === "manage" && (
            <div className="space-y-6">
              {/* Overview Stats Strip */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
                <div className="rounded-2xl border border-border/70 bg-card/85 p-4 shadow-sm">
                  <p className="text-xs font-medium text-muted-foreground">Total posts</p>
                  <p className="mt-1 font-display text-2xl font-bold text-foreground">{meta.total}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("PUBLISHED");
                    setMeta((prev) => ({ ...prev, page: 1 }));
                  }}
                  className="text-left rounded-2xl border border-border/70 bg-card/85 p-4 shadow-sm hover:border-primary/40 transition-colors"
                >
                  <p className="text-xs font-medium text-muted-foreground">Published (page)</p>
                  <p className="mt-1 font-display text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                    {publishedOnPage}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter("DRAFT");
                    setMeta((prev) => ({ ...prev, page: 1 }));
                  }}
                  className="text-left rounded-2xl border border-border/70 bg-card/85 p-4 shadow-sm hover:border-primary/40 transition-colors"
                >
                  <p className="text-xs font-medium text-muted-foreground">Drafts (page)</p>
                  <p className="mt-1 font-display text-2xl font-bold text-amber-600 dark:text-amber-400">
                    {draftsOnPage}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={openNewPostEditor}
                  className="text-left rounded-2xl border border-primary/30 bg-primary/10 p-4 shadow-sm hover:bg-primary/15 transition-colors"
                >
                  <p className="text-xs font-medium text-primary">Quick action</p>
                  <p className="mt-1 font-display text-base font-semibold text-foreground flex items-center gap-1.5">
                    <PenSquare className="h-4 w-4 text-primary" />
                    Write new post
                  </p>
                </button>
              </div>

              <Card className="border-border bg-card admin-surface">
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <CardTitle className="font-display text-xl">All posts</CardTitle>
                    <p className="text-sm text-muted-foreground">Search, filter, publish, preview, or edit articles</p>
                  </div>
                  <Button size="sm" className="gap-1.5 shrink-0" onClick={openNewPostEditor}>
                    <PenSquare className="h-3.5 w-3.5" />
                    New post
                  </Button>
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
                        className="rounded-xl border border-border/70 bg-background/60 p-4 flex flex-col gap-4 md:flex-row md:items-center md:justify-between hover:border-primary/30 transition-colors"
                      >
                        <div className="flex items-start gap-4 min-w-0">
                          <div className="hidden sm:block w-24 aspect-video rounded-lg border border-border/50 bg-muted/40 overflow-hidden shrink-0">
                            {post.heroImageUrl ? (
                              <img
                                src={post.heroImageUrl}
                                alt={post.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-xs font-display font-bold text-muted-foreground/60">
                                NH
                              </div>
                            )}
                          </div>
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-semibold text-base sm:text-lg leading-snug">{post.title}</p>
                              <Badge variant={post.status === "PUBLISHED" ? "default" : "secondary"}>
                                {post.status === "PUBLISHED" ? "Published" : "Draft"}
                              </Badge>
                              {post.featured && <Badge variant="outline">Featured</Badge>}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                              /blog/{post.slug} · Updated {new Date(post.updatedAt).toLocaleDateString("en-US")}
                            </p>
                            {post.tags.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {post.tags.map((tag) => (
                                  <Badge key={tag} variant="outline" className="text-[11px]">
                                    {tag}
                                  </Badge>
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
                            disabled={togglingPostId === post.id}
                            onClick={() => void handleTogglePostStatus(post)}
                          >
                            {togglingPostId === post.id
                              ? "Updating..."
                              : post.status === "PUBLISHED"
                                ? "Unpublish"
                                : "Publish"}
                          </Button>
                          <Button variant="secondary" size="sm" asChild>
                            <Link href={`/admin/preview/${post.id}`} target="_blank" rel="noreferrer">
                              Preview
                            </Link>
                          </Button>
                          {post.status === "PUBLISHED" && post.slug && (
                            <Button variant="outline" size="sm" asChild>
                              <Link href={`/blog/${post.slug}`} target="_blank" rel="noreferrer">
                                View
                              </Link>
                            </Button>
                          )}
                          <Button variant="outline" size="sm" onClick={() => handleEdit(post)}>
                            Edit
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => setPendingDeletePost({ id: post.id, title: post.title, slug: post.slug })}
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
            </div>
          )}

          {activeView === "projects" && (
            <>
              <Card className="border-border bg-card admin-surface">
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <CardTitle className="font-display text-xl">
                        {editingProjectId ? "Edit project" : "Create project"}
                      </CardTitle>
                      {isProjectDirty && <Badge variant="secondary">Unsaved</Badge>}
                    </div>
                    <p className="text-sm text-muted-foreground">Showcase your work on the Projects page. (Ctrl+S to save)</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      guardNavigation(() => {
                        setEditingProjectId(null);
                        setProjectForm({ ...emptyProject });
                        setProjectSnapshot(JSON.stringify(emptyProject));
                      })
                    }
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
                          onClick={() =>
                            guardNavigation(() => {
                              setEditingProjectId(null);
                              setProjectForm({ ...emptyProject });
                              setProjectSnapshot(JSON.stringify(emptyProject));
                            })
                          }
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

          {activeView === "landing" && (
            <LandingEditor
              onDirtyChange={setLandingDirty}
              onOpenMediaPicker={(onPick) => openMediaPicker((item) => onPick(item.url))}
            />
          )}

          {activeView === "media" && (
            <Card className="border-border bg-card admin-surface">
              <CardHeader>
                <CardTitle className="font-display text-xl">Media library</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Upload, search, copy URLs, reuse as cover images, or remove unused files from Supabase Storage.
                </p>
              </CardHeader>
              <CardContent>
                <MediaLibraryPanel
                  items={media}
                  loading={mediaLoading}
                  onRefresh={fetchMedia}
                  onDeleteRequest={(item) => setPendingDeleteMedia(item)}
                  selectLabel="Set as post cover"
                  onSelect={(item) => {
                    setForm((prev) => ({
                      ...prev,
                      heroImageUrl: item.url,
                      heroImagePath: item.path || "",
                    }));
                    setActiveView("create");
                    toast({ title: "Cover image selected" });
                  }}
                />
              </CardContent>
            </Card>
          )}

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
          </SidebarInset>
        </SidebarProvider>
      )}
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
                await handleDelete(pendingDeletePost.id, pendingDeletePost.slug);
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
    <Dialog open={mediaPickerOpen} onOpenChange={(open) => !open && setMediaPickerOpen(false)}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Choose from Media Library</DialogTitle>
        </DialogHeader>
        <ScrollArea className="max-h-[70vh] pr-2">
          <MediaLibraryPanel
            compact
            items={media}
            loading={mediaLoading}
            onRefresh={fetchMedia}
            onDeleteRequest={(item) => setPendingDeleteMedia(item)}
            onSelect={(item) => {
              mediaPickerCallback?.(item);
              setMediaPickerOpen(false);
            }}
          />
        </ScrollArea>
      </DialogContent>
    </Dialog>

    <Dialog open={!!pendingNavAction} onOpenChange={(open) => !open && setPendingNavAction(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Discard unsaved changes?</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          You have unsaved edits in the current tab. Leaving now will discard them from this view.
        </p>
        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={() => setPendingNavAction(null)}>
            Stay
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              const action = pendingNavAction;
              setPendingNavAction(null);
              if (activeView === "create") {
                localStorage.removeItem(draftKey);
                setForm(JSON.parse(postSnapshot));
              } else if (activeView === "projects") {
                setProjectForm(JSON.parse(projectSnapshot));
              } else if (activeView === "landing") {
                sessionStorage.removeItem(storageKey);
                setLandingDirty(false);
              }
              action?.();
            }}
          >
            Discard & continue
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
};

export default AdminDashboard;
