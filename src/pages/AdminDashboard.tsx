import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import ReactQuill from "react-quill";
import "react-quill/dist/quill.snow.css";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { apiFetch } from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { ThemeToggle } from "@/components/ThemeToggle";

type PostStatus = "DRAFT" | "PUBLISHED";

interface Post {
  id: number;
  title: string;
  slug: string;
  excerpt?: string | null;
  body: string;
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
  body: "",
  tags: "",
  status: "DRAFT" as PostStatus,
  heroImageUrl: "",
  heroImagePath: "",
  featured: false,
};

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [posts, setPosts] = useState<Post[]>([]);
  const [meta, setMeta] = useState<{ page: number; pageSize: number; total: number }>({
    page: 1,
    pageSize: 10,
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [form, setForm] = useState({ ...emptyPost });
  const [editingId, setEditingId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | PostStatus>("ALL");
  const [tagFilter, setTagFilter] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [editorReady, setEditorReady] = useState(false);
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [label, setLabel] = useState("");
  const [activeView, setActiveView] = useState<"create" | "manage">("create");

  const token = getToken();
  const draftKey = editingId ? `draft_edit_${editingId}` : "draft_new";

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
        navigate("/admin/login");
      } else {
        toast({ title: "Không tải được bài viết", description: message, variant: "destructive" });
      }
    } finally {
      setLoading(false);
    }
  }, [navigate, toast, search, statusFilter, tagFilter, meta.page, meta.pageSize]);

  const fetchMedia = useCallback(async () => {
    setMediaLoading(true);
    try {
      const res = await apiFetch<{ data: MediaItem[] }>("/admin/upload");
      setMedia(res.data);
    } catch (err: unknown) {
      toast({ title: "Không tải được thư viện ảnh", description: getErrorMessage(err), variant: "destructive" });
    } finally {
      setMediaLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!token) {
      navigate("/admin/login");
      return;
    }
    fetchPosts();
    setEditorReady(true);
  }, [token, fetchPosts, navigate]);

  useEffect(() => {
    const saved = localStorage.getItem(draftKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setForm({ ...emptyPost, ...parsed });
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
      const payload = {
        title: form.title,
        slug: form.slug || undefined,
        excerpt: form.excerpt || undefined,
        body: form.body,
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
        await apiFetch(`/admin/posts/${editingId}`, { method: "PUT", body: JSON.stringify(payload) });
        toast({ title: "Đã cập nhật bài viết" });
        localStorage.removeItem(draftKey);
      } else {
        await apiFetch("/admin/posts", { method: "POST", body: JSON.stringify(payload) });
        toast({ title: "Đã tạo bài viết" });
        localStorage.removeItem(draftKey);
      }
      setForm({ ...emptyPost });
      setEditingId(null);
      setMeta((prev) => ({ ...prev, page: 1 }));
      fetchPosts();
    } catch (err: unknown) {
      toast({ title: "Lưu thất bại", description: getErrorMessage(err), variant: "destructive" });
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
      body: post.body,
      tags: post.tags.join(", "),
      status: post.status,
      heroImageUrl: post.heroImageUrl || "",
      heroImagePath: post.heroImagePath || "",
      featured: post.featured,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id: number) => {
    const confirmed = window.confirm("Xóa bài viết này?");
    if (!confirmed) return;
    try {
      await apiFetch(`/admin/posts/${id}`, { method: "DELETE" });
      toast({ title: "Đã xóa bài viết" });
      fetchPosts();
    } catch (err: unknown) {
      toast({ title: "Xóa thất bại", description: getErrorMessage(err), variant: "destructive" });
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
      toast({ title: "Đã upload ảnh" });
      fetchMedia();
    } catch (err: unknown) {
      toast({ title: "Upload thất bại", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  const displayedTags = useMemo(() => {
    const all = new Set<string>();
    posts.forEach((p) => p.tags.forEach((t) => all.add(t)));
    return Array.from(all);
  }, [posts]);

  const handleLogout = () => {
    clearToken();
    navigate("/admin/login");
  };

  const totalPages = Math.max(1, Math.ceil(meta.total / meta.pageSize));

  const quillModules = useMemo(
    () => ({
      toolbar: [
        [{ header: [1, 2, 3, false] }],
        [{ font: [] }, { size: [] }],
        ["bold", "italic", "underline", "strike", { color: [] }, { background: [] }],
        [{ script: "sub" }, { script: "super" }],
        [{ list: "ordered" }, { list: "bullet" }, { indent: "-1" }, { indent: "+1" }],
        [{ align: [] }],
        ["blockquote", "code-block"],
        ["link", "image"],
        ["clean"],
      ],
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
    "image",
  ];

  return (
    <div className="min-h-screen bg-gradient-subtle text-foreground pb-16">
      <header className="sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <p className="font-display text-xl">Admin Panel</p>
            <p className="text-sm text-muted-foreground">Quản lý blog & nội dung</p>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Button variant="outline" size="sm" onClick={() => navigate("/")}>
              Về trang chủ
            </Button>
            <Button variant="destructive" size="sm" onClick={handleLogout}>
              Đăng xuất
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-6 pt-8 flex gap-6 items-start">
        <aside className="w-64 shrink-0">
          <Card className="border-border bg-card">
            <CardHeader>
              <CardTitle className="font-display text-lg">Menu</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                variant={activeView === "create" ? "default" : "outline"}
                className="w-full justify-start"
                onClick={() => setActiveView("create")}
              >
                Tạo bài viết
              </Button>
              <Button
                variant={activeView === "manage" ? "default" : "outline"}
                className="w-full justify-start"
                onClick={() => setActiveView("manage")}
              >
                Quản lý bài viết
              </Button>
            </CardContent>
          </Card>
        </aside>

        <div className="flex-1 grid gap-6">
          {activeView === "create" && (
            <Card className="border-border bg-card">
              <CardHeader>
                <CardTitle className="font-display text-xl">{editingId ? "Sửa bài viết" : "Tạo bài viết mới"}</CardTitle>
              </CardHeader>
              <CardContent>
                <form className="space-y-4" onSubmit={handleSubmit}>
                  <div className="space-y-2">
                    <Label>Tiêu đề</Label>
                    <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
                  </div>
                  <div className="space-y-2">
                    <Label>Slug (tùy chọn)</Label>
                    <Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Trạng thái</Label>
                    <Select value={form.status} onValueChange={(v: PostStatus) => setForm({ ...form, status: v })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="DRAFT">Nháp</SelectItem>
                        <SelectItem value="PUBLISHED">Xuất bản</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Excerpt</Label>
                    <Textarea rows={2} value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label>Nội dung (WYSIWYG)</Label>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Switch checked={showPreview} onCheckedChange={setShowPreview} /> Preview
                      </div>
                    </div>
                    <Tabs value={showPreview ? "preview" : "edit"} onValueChange={(v) => setShowPreview(v === "preview")}>
                      <TabsList className="grid grid-cols-2">
                        <TabsTrigger value="edit">Soạn thảo</TabsTrigger>
                        <TabsTrigger value="preview">Preview</TabsTrigger>
                      </TabsList>
                      <TabsContent value="edit">
                        <div className="rounded-lg border border-border/60 bg-background/60 editor-shell">
                          <div className="sticky top-20 z-20">
                            <div className="ql-toolbar ql-snow rounded-t-lg border-b border-border/60 bg-background/90 backdrop-blur">
                              {/* The actual toolbar will be rendered by ReactQuill when using default toolbar */}
                            </div>
                          </div>
                          {editorReady ? (
                            <ReactQuill
                              theme="snow"
                              value={form.body}
                              onChange={(value) => setForm({ ...form, body: value })}
                              modules={quillModules}
                              formats={quillFormats}
                              placeholder="Soạn nội dung, chèn ảnh, format văn bản..."
                            />
                          ) : (
                            <Textarea
                              rows={8}
                              value={form.body}
                              onChange={(e) => setForm({ ...form, body: e.target.value })}
                              required
                            />
                          )}
                        </div>
                      </TabsContent>
                      <TabsContent value="preview">
                        {form.body ? (
                          <div
                            className="rounded-lg border border-border/60 p-3 bg-background/60 prose prose-invert max-w-none"
                            dangerouslySetInnerHTML={{ __html: form.body }}
                          />
                        ) : (
                          <p className="text-muted-foreground text-sm">Chưa có nội dung.</p>
                        )}
                      </TabsContent>
                    </Tabs>
                  </div>
                  <div className="space-y-2">
                    <Label>Tags (phân tách bằng dấu phẩy)</Label>
                    <Input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border border-border/60 px-3 py-2">
                    <div>
                      <p className="font-medium text-sm">Đặt làm bài nổi bật</p>
                      <p className="text-xs text-muted-foreground">Hiển thị ưu tiên ở đầu trang blog</p>
                    </div>
                    <Switch checked={form.featured} onCheckedChange={(checked) => setForm({ ...form, featured: checked })} />
                  </div>
                  <div className="space-y-2">
                    <Label>Ảnh hero URL</Label>
                    <Input
                      value={form.heroImageUrl}
                      onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
                      placeholder="https://..."
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Hoặc upload ảnh</Label>
                    <Input
                      placeholder="Ghi nhãn ảnh (tùy chọn)"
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
                  <div className="flex justify-end">
                    <Dialog onOpenChange={(open) => open && fetchMedia()}>
                      <DialogTrigger asChild>
                        <Button type="button" variant="outline" size="sm">
                          Thư viện ảnh
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl">
                        <DialogHeader>
                          <DialogTitle>Thư viện ảnh</DialogTitle>
                        </DialogHeader>
                        <div className="h-80">
                          {mediaLoading ? (
                            <p className="text-muted-foreground text-sm">Đang tải...</p>
                          ) : media.length === 0 ? (
                            <p className="text-muted-foreground text-sm">Chưa có ảnh nào.</p>
                          ) : (
                            <ScrollArea className="h-72">
                              <div className="space-y-3">
                                {media.map((item) => (
                                  <div
                                    key={item.id}
                                    className="flex items-center gap-3 rounded border border-border/60 p-2 bg-background/60"
                                  >
                                    <img src={item.url} alt={item.label || ""} className="w-16 h-16 object-cover rounded" />
                                    <div className="flex-1 space-y-1">
                                      <p className="text-sm font-medium truncate">{item.label || "Không có nhãn"}</p>
                                      <p className="text-xs text-muted-foreground truncate">{item.url}</p>
                                      <p className="text-[11px] text-muted-foreground">
                                        {new Date(item.createdAt).toLocaleString("vi-VN")}
                                      </p>
                                    </div>
                                    <div className="flex flex-col gap-2">
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant="outline"
                                        onClick={async () => {
                                          await navigator.clipboard.writeText(item.url);
                                          toast({ title: "Đã copy URL" });
                                        }}
                                      >
                                        Copy URL
                                      </Button>
                                      <Button
                                        type="button"
                                        size="xs"
                                        variant="destructive"
                                        onClick={async () => {
                                          const ok = window.confirm("Xóa ảnh này?");
                                          if (!ok) return;
                                          try {
                                            await apiFetch(`/admin/upload/${item.id}`, { method: "DELETE" });
                                            setMedia((prev) => prev.filter((m) => m.id !== item.id));
                                            toast({ title: "Đã xóa ảnh" });
                                          } catch (err: unknown) {
                                            toast({
                                              title: "Xóa thất bại",
                                              description: getErrorMessage(err),
                                              variant: "destructive",
                                            });
                                          }
                                        }}
                                      >
                                        Xóa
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
                  </div>
                  <Button type="submit" className="w-full" disabled={saving}>
                    {saving ? "Đang lưu..." : editingId ? "Cập nhật" : "Tạo mới"}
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
                      Hủy chỉnh sửa
                    </Button>
                  )}
                </form>
              </CardContent>
            </Card>
          )}

          {activeView === "manage" && (
            <Card className="border-border bg-card">
              <CardHeader className="flex flex-row items-center justify-between">
                <div className="space-y-1">
                  <CardTitle className="font-display text-xl">Danh sách bài viết</CardTitle>
                  <p className="text-sm text-muted-foreground">Tìm kiếm, lọc, phân trang</p>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-4 gap-3 mb-4">
                  <Input
                    placeholder="Tìm tiêu đề/nội dung..."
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
                      <SelectValue placeholder="Trạng thái" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Tất cả</SelectItem>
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
                      <SelectValue placeholder="Lọc theo tag" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__all">Tất cả tags</SelectItem>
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
                          {n} / trang
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {loading ? (
                  <p className="text-muted-foreground">Đang tải...</p>
                ) : posts.length === 0 ? (
                  <p className="text-muted-foreground">Chưa có bài viết nào.</p>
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
                          <Button variant="outline" size="sm" onClick={() => handleEdit(post)}>
                            Sửa
                          </Button>
                          <Button variant="destructive" size="sm" onClick={() => handleDelete(post.id)}>
                            Xóa
                          </Button>
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <span>
                        Trang {meta.page} / {totalPages} (tổng {meta.total})
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={meta.page <= 1}
                          onClick={() => setMeta((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
                        >
                          Trước
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={meta.page >= totalPages}
                          onClick={() => setMeta((prev) => ({ ...prev, page: prev.page + 1 }))}
                        >
                          Sau
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
