"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { ArrowRight, Clock, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";

interface Post {
  id: number;
  title: string;
  slug: string;
  excerpt?: string | null;
  body?: string;
  tags: string[];
  heroImageUrl?: string | null;
  status: "DRAFT" | "PUBLISHED";
  featured: boolean;
  publishedAt?: string | null;
  createdAt: string;
  readingMinutes?: number;
}

export interface PostsResponse {
  data: Post[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
  };
}

const formatDate = (value?: string | null) => {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const estimateClientReadingMinutes = (body?: string) => {
  if (!body) return 0;
  const text = body
    .replace(/"type"\s*:\s*"[^"]+"/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[{}\[\]"]/g, " ");
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return words > 0 ? Math.max(1, Math.ceil(words / 200)) : 0;
};

const Blog = ({ initial }: { initial: PostsResponse }) => {
  const [search, setSearch] = useState("");
  const [selectedTag, setSelectedTag] = useState("");

  const { data, isLoading, isError } = useQuery<PostsResponse>({
    initialData: search ? undefined : initial,
    staleTime: 60000,
    queryKey: ["posts", search],
    queryFn: () => apiFetch<PostsResponse>(`/posts?pageSize=50${search ? `&q=${encodeURIComponent(search)}` : ""}`),
  });

  const allPosts = useMemo(() => data?.data ?? [], [data]);

  const availableTags = useMemo(() => {
    const tags = new Set<string>();
    initial.data.forEach((p) => p.tags.forEach((t) => tags.add(t)));
    allPosts.forEach((p) => p.tags.forEach((t) => tags.add(t)));
    return Array.from(tags);
  }, [initial.data, allPosts]);

  const posts = useMemo(() => {
    if (!selectedTag) return allPosts;
    return allPosts.filter((p) => p.tags.includes(selectedTag));
  }, [allPosts, selectedTag]);

  const featuredPost = useMemo(
    () => (search || selectedTag ? undefined : posts.find((p) => p.featured) ?? posts[0]),
    [posts, search, selectedTag],
  );
  const regularPosts = useMemo(
    () => posts.filter((p) => !featuredPost || p.id !== featuredPost.id),
    [posts, featuredPost],
  );

  const getReadingMinutes = (post: Post) =>
    post.readingMinutes ?? estimateClientReadingMinutes(post.body);

  return (
    <div className="public-site min-h-screen bg-background">
      <Header />
      <main className="pt-24 sm:pt-32 pb-14 sm:pb-20">
        <div className="container mx-auto">
          <div className="page-title">
            <span className="kicker">Field notes</span>
            <h1 className="font-display text-4xl md:text-5xl font-semibold text-foreground mb-4">
              Guides & <span className="text-primary">Insights</span>
            </h1>
            <p className="text-muted-foreground text-base sm:text-lg">
              Practical guides on email marketing, CRM systems, and automation for growing businesses.
            </p>
          </div>

          <div className="flex flex-col gap-3.5 sm:gap-4 mb-8 sm:mb-10">
            <div className="max-w-xl">
              <div className="relative">
                <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
                <Input
                  aria-label="Search articles"
                  placeholder="Search articles..."
                  className="h-11 pl-10 text-base md:text-sm bg-card border-border"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            {availableTags.length > 0 && (
              <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap sm:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                <Button
                  type="button"
                  size="sm"
                  variant={selectedTag === "" ? "default" : "outline"}
                  className="shrink-0 rounded-full h-10 sm:h-8 px-4 text-xs"
                  onClick={() => setSelectedTag("")}
                >
                  All
                </Button>
                {availableTags.map((tag) => (
                  <Button
                    key={tag}
                    type="button"
                    size="sm"
                    variant={selectedTag === tag ? "default" : "outline"}
                    className="shrink-0 rounded-full h-10 sm:h-8 px-4 text-xs"
                    onClick={() => setSelectedTag((prev) => (prev === tag ? "" : tag))}
                  >
                    {tag}
                  </Button>
                ))}
              </div>
            )}
          </div>

          {isLoading && <p className="text-muted-foreground text-center py-8">Loading articles...</p>}
          {isError && <p className="text-destructive text-center py-8">Unable to load articles.</p>}
          {!isLoading && !isError && !posts.length && (
            <p className="text-muted-foreground text-center py-8">
              {search || selectedTag ? "No matching articles found." : "No articles yet."}
            </p>
          )}

          {/* Featured Post */}
          {featuredPost && (
            <article className="feature grid md:grid-cols-[1.08fr_1fr] items-center gap-6 md:gap-10 mb-12">
              <Link
                href={`/blog/${featuredPost.slug}`}
                className="block aspect-video rounded-2xl border border-border/60 bg-muted/40 overflow-hidden group"
              >
                {featuredPost.heroImageUrl ? (
                  <img
                    src={featuredPost.heroImageUrl}
                    alt={featuredPost.title}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    fetchPriority="high"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                    <span className="font-display text-4xl text-primary/60">NH</span>
                  </div>
                )}
              </Link>
              <div className="flex flex-col justify-center min-w-0">
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <Badge className="uppercase text-[10px] tracking-wider">Featured</Badge>
                  {featuredPost.tags.map((tag) => (
                    <Badge key={tag} variant="outline" className="uppercase text-[11px] tracking-wider">
                      {tag}
                    </Badge>
                  ))}
                  {featuredPost.publishedAt && (
                    <span className="text-xs text-muted-foreground">{formatDate(featuredPost.publishedAt)}</span>
                  )}
                  {getReadingMinutes(featuredPost) > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      {getReadingMinutes(featuredPost)} min read
                    </span>
                  )}
                </div>
                <h2 className="font-display text-2xl md:text-3xl font-semibold leading-snug text-foreground mb-3 hover:text-primary transition-colors">
                  <Link href={`/blog/${featuredPost.slug}`}>{featuredPost.title}</Link>
                </h2>
                {featuredPost.excerpt && (
                  <p className="text-muted-foreground leading-relaxed mb-5 line-clamp-3">
                    {featuredPost.excerpt}
                  </p>
                )}
                <div>
                  <Link
                    href={`/blog/${featuredPost.slug}`}
                    className="inline-flex min-h-[44px] items-center gap-2 text-primary hover:gap-3 transition-all text-sm font-medium"
                  >
                    Read article
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            </article>
          )}

          {/* Regular Posts Grid */}
          {regularPosts.length > 0 && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {regularPosts.map((post) => {
                const mins = getReadingMinutes(post);
                return (
                  <article
                    key={post.id}
                    className="group flex flex-col h-full rounded-2xl border border-border/70 bg-card/80 p-4 hover:border-primary/40 hover:shadow-card transition-all"
                  >
                    <Link
                      href={`/blog/${post.slug}`}
                      className="block aspect-video rounded-xl border border-border/50 bg-muted/30 mb-4 overflow-hidden"
                    >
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
                    </Link>

                    <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5 min-h-[24px]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {post.tags.slice(0, 2).map((tag) => (
                          <Badge key={tag} variant="outline" className="uppercase text-[10px] tracking-wider">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground ml-auto">
                        {post.publishedAt && <span>{formatDate(post.publishedAt)}</span>}
                        {mins > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {mins}m
                          </span>
                        )}
                      </div>
                    </div>

                    <h3 className="font-display text-lg font-semibold leading-snug text-foreground mb-2 group-hover:text-primary transition-colors line-clamp-2">
                      <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                    </h3>

                    {post.excerpt && (
                      <p className="text-muted-foreground text-sm leading-relaxed line-clamp-2 mb-4">
                        {post.excerpt}
                      </p>
                    )}

                    <div className="mt-auto pt-1 border-t border-border/40">
                      <Link
                        href={`/blog/${post.slug}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-primary group-hover:gap-2.5 transition-all"
                      >
                        Read article
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Blog;
