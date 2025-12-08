import { Link, useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";

interface Post {
  id: number;
  title: string;
  slug: string;
  excerpt?: string | null;
  body: string;
  tags: string[];
  heroImageUrl?: string | null;
  featured: boolean;
  publishedAt?: string | null;
}

const formatDate = (value?: string | null) => {
  if (!value) return "";
  return new Date(value).toLocaleDateString("vi-VN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const BlogPost = () => {
  const params = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const slug = params.slug || "";

  const { data, isLoading, isError } = useQuery<Post>({
    queryKey: ["post", slug],
    queryFn: () => apiFetch<Post>(`/posts/${slug}`),
    enabled: Boolean(slug),
  });

  const bodyIsHtml = useMemo(() => /<[^>]+>/.test(data?.body || ""), [data?.body]);

  const bodyContent = useMemo(() => {
    if (!data?.body) return null;
    if (bodyIsHtml) {
      return (
        <div
          className="prose prose-invert prose-lg max-w-none"
          dangerouslySetInnerHTML={{ __html: data.body }}
        />
      );
    }
    return (
      <div className="prose prose-invert prose-lg max-w-none">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{data.body}</ReactMarkdown>
      </div>
    );
  }, [data?.body, bodyIsHtml]);

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="pt-28 pb-16">
        <div className="container mx-auto px-6 max-w-4xl">
          <div className="mb-6">
            <Button variant="outline" onClick={() => navigate(-1)} size="sm">
              ← Quay lại
            </Button>
          </div>

          {isLoading && <p className="text-muted-foreground">Đang tải bài viết...</p>}
          {isError && <p className="text-destructive">Không tìm thấy bài viết.</p>}

          {data && (
            <>
              <div className="space-y-4 mb-8">
                <div className="flex items-center gap-2 flex-wrap">
                  {data.tags.map((tag) => (
                    <Badge key={tag} variant="outline" className="uppercase text-[11px] tracking-wider">
                      {tag}
                    </Badge>
                  ))}
                  {data.publishedAt && (
                    <span className="text-xs text-muted-foreground">{formatDate(data.publishedAt)}</span>
                  )}
                </div>
                <h1 className="font-display text-3xl md:text-4xl font-semibold leading-tight text-foreground">
                  {data.title}
                </h1>
                {data.excerpt && <p className="text-lg text-muted-foreground">{data.excerpt}</p>}
              </div>

              {data.heroImageUrl && (
                <div className="rounded-2xl overflow-hidden border border-border/60 mb-8">
                  <img src={data.heroImageUrl} alt={data.title} className="w-full h-auto object-cover" loading="lazy" />
                </div>
              )}

              {bodyContent}

              <div className="mt-10 flex items-center justify-between text-sm text-muted-foreground">
                <Link to="/blog" className="text-primary hover:underline">
                  ← Xem thêm bài viết
                </Link>
                <span>Nhan Ho Blog</span>
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default BlogPost;
