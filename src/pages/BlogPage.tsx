import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { ArrowRight, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { apiFetch } from "@/lib/api";
import Seo from "@/components/Seo";

interface Post {
  id: number;
  title: string;
  slug: string;
  excerpt?: string | null;
  body: string;
  tags: string[];
  heroImageUrl?: string | null;
  status: "DRAFT" | "PUBLISHED";
  featured: boolean;
  publishedAt?: string | null;
  createdAt: string;
}

interface PostsResponse {
  data: Post[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
  };
}

const formatDate = (value?: string | null) => {
  if (!value) return "";
  return new Date(value).toLocaleDateString("vi-VN", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const Blog = () => {
  const [search, setSearch] = useState("");

  const { data, isLoading, isError } = useQuery<PostsResponse>({
    queryKey: ["posts", search],
    queryFn: () => apiFetch<PostsResponse>(`/posts${search ? `?q=${encodeURIComponent(search)}` : ""}`),
  });

  const posts = useMemo(() => data?.data ?? [], [data]);

  const featuredPost = useMemo(() => posts.find((p) => p.featured) ?? posts[0], [posts]);
  const regularPosts = useMemo(() => posts.filter((p) => !featuredPost || p.id !== featuredPost.id), [posts, featuredPost]);

  return (
    <div className="min-h-screen bg-background">
      <Seo
        title="Blog | Nhan Ho"
        description="Guides on marketing operations, CRM systems, automation, and growth engineering."
        canonicalPath="/blog"
      />
      <Header />
      <main className="pt-28 sm:pt-32 pb-16 sm:pb-20">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="max-w-3xl mx-auto text-center mb-12">
            <h1 className="font-display text-4xl md:text-5xl font-semibold text-foreground mb-4">
              Guides & <span className="text-primary">Insights</span>
            </h1>
            <p className="text-muted-foreground text-lg">
              Practical guides on email marketing, CRM systems, and automation for growing businesses.
            </p>
          </div>

          <div className="max-w-xl mx-auto mb-12">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search articles..."
                className="pl-9 bg-secondary/40 border-border"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {isLoading && <p className="text-muted-foreground text-center">Loading articles...</p>}
          {isError && <p className="text-destructive text-center">Unable to load articles.</p>}
          {!isLoading && !posts.length && (
            <p className="text-muted-foreground text-center">No articles yet.</p>
          )}

          {/* Featured Post */}
          {featuredPost && (
            <article className="grid md:grid-cols-2 gap-6 mb-12">
              <div className="aspect-[4/3] rounded-2xl bg-primary/10 flex items-center justify-center overflow-hidden">
                {featuredPost.heroImageUrl ? (
                  <img
                    src={featuredPost.heroImageUrl}
                    alt={featuredPost.title}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                    <span className="font-display text-4xl text-primary/60">NH</span>
                  </div>
                )}
              </div>
              <div className="flex flex-col justify-center">
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  {featuredPost.tags.map((tag) => (
                    <Badge key={tag} variant="outline" className="uppercase text-[11px] tracking-wider">
                      {tag}
                    </Badge>
                  ))}
                  {featuredPost.publishedAt && (
                    <span className="text-xs text-muted-foreground">{formatDate(featuredPost.publishedAt)}</span>
                  )}
                </div>
                <h2 className="font-display text-2xl md:text-3xl font-semibold text-foreground mb-3 hover:text-primary transition-colors">
                  <Link to={`/blog/${featuredPost.slug}`}>{featuredPost.title}</Link>
                </h2>
                {featuredPost.excerpt && <p className="text-muted-foreground mb-6">{featuredPost.excerpt}</p>}
                <Link
                  to={`/blog/${featuredPost.slug}`}
                  className="inline-flex items-center gap-2 text-primary hover:gap-3 transition-all text-sm font-medium"
                >
                  Read more
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </article>
          )}

          {/* Regular Posts Grid */}
          <div className="grid md:grid-cols-3 gap-6">
            {regularPosts.map((post) => (
              <article key={post.id} className="group rounded-xl border border-border/60 bg-card/60 p-4 hover:border-primary/40 transition-colors">
                <div className="aspect-[4/3] rounded-lg bg-primary/10 mb-3 overflow-hidden">
                  {post.heroImageUrl ? (
                    <img
                      src={post.heroImageUrl}
                      alt={post.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center group-hover:scale-105 transition-transform duration-300">
                      <span className="font-display text-2xl text-primary/60">NH</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  {post.tags.slice(0, 2).map((tag) => (
                    <Badge key={tag} variant="outline" className="uppercase text-[11px] tracking-wider">
                      {tag}
                    </Badge>
                  ))}
                  {post.publishedAt && (
                    <span className="text-xs text-muted-foreground">{formatDate(post.publishedAt)}</span>
                  )}
                </div>
                <h3 className="font-display text-lg font-semibold text-foreground mb-2 group-hover:text-primary transition-colors">
                  <Link to={`/blog/${post.slug}`}>{post.title}</Link>
                </h3>
                {post.excerpt && <p className="text-muted-foreground text-sm line-clamp-3">{post.excerpt}</p>}
              </article>
            ))}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Blog;
