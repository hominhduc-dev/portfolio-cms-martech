import { Link, useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { JSONContent } from "@tiptap/react";
import { getHtmlFromJson } from "@/components/RichTextEditor";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api";
import Seo from "@/components/Seo";
import { toAbsoluteUrl } from "@/lib/seo";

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
  updatedAt?: string | null;
}

const formatDate = (value?: string | null) => {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const nodeText = (node?: JSONContent): string => {
  if (!node) return "";
  if (typeof node.text === "string") return node.text;
  if (Array.isArray(node.content)) return node.content.map((child) => nodeText(child)).join("");
  return "";
};

const stripHeroImages = (node: JSONContent, heroImageUrl?: string | null): JSONContent | null => {
  if (
    node.type === "image" &&
    heroImageUrl &&
    (node as { attrs?: { src?: string } }).attrs?.src === heroImageUrl
  ) {
    return null;
  }
  if (Array.isArray(node.content)) {
    const nextContent = node.content
      .map((child) => stripHeroImages(child as JSONContent, heroImageUrl))
      .filter(Boolean) as JSONContent[];
    return { ...node, content: nextContent };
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
      skipped += 1; // skip title + excerpt blocks in body rendering
      continue;
    }

    const maybeCleaned = stripHeroImages(node, heroImageUrl);
    if (maybeCleaned) cleaned.push(maybeCleaned);
  }

  return { ...doc, content: cleaned };
};

type TocItem = { id: string; text: string; level: 2 | 3 };

const slugify = (value: string, used: Set<string>, index: number) => {
  const base = value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  const safeBase = base || `section-${index + 1}`;
  let slug = safeBase;
  let count = 1;
  while (used.has(slug)) {
    count += 1;
    slug = `${safeBase}-${count}`;
  }
  used.add(slug);
  return slug;
};

const buildTocFromHtml = (html: string) => {
  if (typeof window === "undefined" || !html) {
    return { html, toc: [] as TocItem[] };
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const headings = Array.from(doc.querySelectorAll("h2, h3"));
  const used = new Set<string>();
  const toc: TocItem[] = [];

  headings.forEach((heading, index) => {
    const text = heading.textContent?.trim();
    if (!text) return;
    const level = heading.tagName === "H3" ? 3 : 2;
    const id = slugify(text, used, index);
    heading.setAttribute("id", id);
    toc.push({ id, text, level });
  });

  return { html: doc.body.innerHTML, toc };
};

const BlogPost = () => {
  const params = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const slug = params.slug || "";
  const [activeTocId, setActiveTocId] = useState("");
  const tocDesktopRef = useRef<HTMLDivElement | null>(null);
  const tocMobileRef = useRef<HTMLDivElement | null>(null);
  const tocMobileDetailsRef = useRef<HTMLDetailsElement | null>(null);

  const { data, isLoading, isError } = useQuery<Post>({
    queryKey: ["post", slug],
    queryFn: () => apiFetch<Post>(`/posts/${slug}`),
    enabled: Boolean(slug),
  });

  const { bodyHtml, bodyFallback, toc } = useMemo(() => {
    if (!data?.body) return { bodyHtml: "", bodyFallback: null, toc: [] as TocItem[] };
    try {
      const parsed = JSON.parse(data.body) as JSONContent;
      const cleaned = stripMetaFromDoc(parsed, data.heroImageUrl);
      const { html, toc } = buildTocFromHtml(getHtmlFromJson(cleaned));
      return { bodyHtml: html, bodyFallback: null, toc };
    } catch {
      const bodyIsHtml = /<[^>]+>/.test(data.body || "");
      if (bodyIsHtml) {
        const { html, toc } = buildTocFromHtml(data.body);
        return { bodyHtml: html, bodyFallback: null, toc };
      }
      return {
        bodyHtml: "",
        bodyFallback: <ReactMarkdown remarkPlugins={[remarkGfm]}>{data.body}</ReactMarkdown>,
        toc: [],
      };
    }
  }, [data?.body, data?.heroImageUrl]);

  useEffect(() => {
    if (!toc.length) return;
    setActiveTocId(toc[0]?.id || "");

    const headings = toc
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (!headings.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (!visible.length) return;
        visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        setActiveTocId(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -70% 0px", threshold: 0.1 },
    );

    headings.forEach((heading) => observer.observe(heading));
    return () => observer.disconnect();
  }, [toc, bodyHtml]);

  useEffect(() => {
    if (!activeTocId) return;
    const scrollIntoView = (container: HTMLDivElement | null) => {
      if (!container) return;
      const active = container.querySelector<HTMLElement>(`[data-toc-id="${activeTocId}"]`);
      if (!active) return;
      active.scrollIntoView({ block: "nearest" });
    };
    scrollIntoView(tocDesktopRef.current);
    scrollIntoView(tocMobileRef.current);
  }, [activeTocId]);

  const handleTocClick = (id: string) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const target = document.getElementById(id);
    if (!target) return;
    const scrollToTarget = () => {
      const header = document.querySelector("header");
      const offset = header ? header.getBoundingClientRect().height + 20 : 120;
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top, behavior: "smooth" });
    };

    if (tocMobileDetailsRef.current?.open) {
      tocMobileDetailsRef.current.open = false;
      setTimeout(scrollToTarget, 80);
      return;
    }

    scrollToTarget();
  };

  return (
    <div className="min-h-screen bg-background">
      <Seo
        title={data?.title ? `${data.title} | Nhan Ho` : "Blog | Nhan Ho"}
        description={data?.excerpt || "Read the latest insights on marketing operations and growth systems."}
        canonicalPath={slug ? `/blog/${slug}` : "/blog"}
        image={data?.heroImageUrl || undefined}
        type="article"
        publishedTime={data?.publishedAt || undefined}
        jsonLd={
          data
            ? {
                "@context": "https://schema.org",
                "@type": "BlogPosting",
                headline: data.title,
                description: data.excerpt || undefined,
                datePublished: data.publishedAt || undefined,
                dateModified: data.updatedAt || data.publishedAt || undefined,
                image: data.heroImageUrl ? [toAbsoluteUrl(data.heroImageUrl)] : undefined,
                author: {
                  "@type": "Person",
                  name: "Nhan Ho",
                },
                mainEntityOfPage: toAbsoluteUrl(`/blog/${data.slug}`),
              }
            : undefined
        }
      />
      <Header />
      <main className="pt-24 sm:pt-28 pb-16">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="mx-auto w-full max-w-6xl">
            <div className="grid gap-10 lg:grid-cols-[240px_minmax(0,1fr)]">
              {toc.length > 0 && (
                <aside className="hidden lg:block">
                  <div className="sticky top-28 max-h-[calc(100vh-30rem)] overflow-y-auto rounded-xl border border-border/60 bg-primary/20 dark:bg-primary/10 dark:border-primary/30 dark:ring-1 dark:ring-primary/30 p-5 shadow-card">
                    <p className="text-sm font-semibold text-foreground">On this page</p>
                    <nav ref={tocDesktopRef} className="mt-3 space-y-2 text-sm pr-1">
                      {toc.map((item) => (
                        <a
                          key={item.id}
                          href={`#${item.id}`}
                          onClick={handleTocClick(item.id)}
                          data-toc-id={item.id}
                          aria-current={activeTocId === item.id ? "true" : undefined}
                          className={`block transition-colors hover:text-primary ${
                            activeTocId === item.id
                              ? "text-primary font-semibold"
                              : item.level === 3
                                ? "pl-3 text-foreground/70"
                                : "text-foreground"
                          }`}
                        >
                          {item.text}
                        </a>
                      ))}
                    </nav>
                  </div>
                </aside>
              )}

              <div className="min-w-0">
                <div className="mx-auto w-full max-w-3xl">
                  <div className="mb-6">
                    <Button variant="outline" onClick={() => navigate(-1)} size="sm">
                      {"< Back"}
                    </Button>
                  </div>

                  {isLoading && <p className="text-muted-foreground">Loading article...</p>}
                  {isError && <p className="text-destructive">Article not found.</p>}

                  {data && (
                    <>
                      <div className="space-y-4 mb-10">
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
                        <h1 className="font-display text-4xl md:text-5xl font-semibold leading-tight text-foreground">
                          {data.title}
                        </h1>
                        {data.excerpt && <p className="text-[17px] leading-[1.65] text-foreground/80">{data.excerpt}</p>}
                      </div>

                      {toc.length > 0 && (
                        <details
                          ref={tocMobileDetailsRef}
                          className="lg:hidden rounded-xl border border-border/60 bg-primary/20 dark:bg-primary/10 dark:border-primary/30 dark:ring-1 dark:ring-primary/30 p-4 shadow-card"
                        >
                          <summary className="cursor-pointer text-sm font-semibold text-foreground">
                            On this page
                          </summary>
                          <nav ref={tocMobileRef} className="mt-3 max-h-48 overflow-y-auto space-y-2 text-sm pr-1">
                            {toc.map((item) => (
                              <a
                                key={item.id}
                                href={`#${item.id}`}
                                onClick={handleTocClick(item.id)}
                                data-toc-id={item.id}
                                aria-current={activeTocId === item.id ? "true" : undefined}
                                className={`block transition-colors hover:text-primary ${
                                  activeTocId === item.id
                                    ? "text-primary font-semibold"
                                    : item.level === 3
                                      ? "pl-3 text-foreground/70"
                                      : "text-foreground"
                                }`}
                              >
                                {item.text}
                              </a>
                            ))}
                          </nav>
                        </details>
                      )}

                      <div className="prose prose-lg max-w-none text-foreground">
                        {bodyFallback}
                        {bodyHtml && <div dangerouslySetInnerHTML={{ __html: bodyHtml }} />}
                      </div>

                      <div className="mt-10 flex items-center justify-between text-sm text-muted-foreground">
                        <Link to="/blog" className="text-primary hover:underline">
                          {"< More articles"}
                        </Link>
                        <span>Nhan Ho Blog</span>
                      </div>
                    </>
                  )}
                </div>
              </div>

            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default BlogPost;
