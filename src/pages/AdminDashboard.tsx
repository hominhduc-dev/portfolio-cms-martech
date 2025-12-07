import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/use-toast";
import { apiFetch } from "@/lib/api";
import { clearToken, getToken } from "@/lib/auth";
import { getErrorMessage } from "@/lib/errors";
import { Switch } from "@/components/ui/switch";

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
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ ...emptyPost });
  const [editingId, setEditingId] = useState<number | null>(null);

  const token = getToken();

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data: Post[] }>("/admin/posts");
      setPosts(res.data);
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
  }, [navigate, toast]);

  useEffect(() => {
    if (!token) {
      navigate("/admin/login");
      return;
    }
    fetchPosts();
  }, [token, fetchPosts, navigate]);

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
      } else {
        await apiFetch("/admin/posts", { method: "POST", body: JSON.stringify(payload) });
        toast({ title: "Đã tạo bài viết" });
      }
      setForm({ ...emptyPost });
      setEditingId(null);
      fetchPosts();
    } catch (err: unknown) {
      toast({ title: "Lưu thất bại", description: getErrorMessage(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (post: Post) => {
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
    try {
      const res = await apiFetch<{ url: string; path?: string }>("/admin/upload", {
        method: "POST",
        body: formData,
      });
      setForm((prev) => ({ ...prev, heroImageUrl: res.url, heroImagePath: res.path || "" }));
      toast({ title: "Đã upload ảnh" });
    } catch (err: unknown) {
      toast({ title: "Upload thất bại", description: getErrorMessage(err), variant: "destructive" });
    }
  };

  const displayedPosts = useMemo(() => posts, [posts]);

  const handleLogout = () => {
    clearToken();
    navigate("/admin/login");
  };

  return (
    <div className="min-h-screen bg-gradient-subtle text-foreground pb-16">
      <header className="sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <p className="font-display text-xl">Admin Dashboard</p>
            <p className="text-sm text-muted-foreground">Quản lý blog & nội dung</p>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={() => navigate("/")}>
              Về trang chủ
            </Button>
            <Button variant="destructive" size="sm" onClick={handleLogout}>
              Đăng xuất
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-6 pt-8 grid lg:grid-cols-3 gap-6 items-start">
        <Card className="lg:col-span-1 border-border bg-card">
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
                <Textarea
                  rows={2}
                  value={form.excerpt}
                  onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Nội dung (markdown/plain)</Label>
                <Textarea
                  rows={6}
                  value={form.body}
                  onChange={(e) => setForm({ ...form, body: e.target.value })}
                  required
                />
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
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleUpload(file);
                  }}
                />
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

        <Card className="lg:col-span-2 border-border bg-card">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-display text-xl">Danh sách bài viết</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-muted-foreground">Đang tải...</p>
            ) : displayedPosts.length === 0 ? (
              <p className="text-muted-foreground">Chưa có bài viết nào.</p>
            ) : (
              <div className="space-y-4">
                {displayedPosts.map((post) => (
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
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AdminDashboard;
