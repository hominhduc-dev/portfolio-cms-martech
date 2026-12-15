"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Calendar, Check, ChevronDown, Clock, Copy, Share2 } from "lucide-react";
import type { TocItem } from "@/lib/render-post";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface Post {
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

export interface RelatedPost {
  id: number;
  title: string;
  slug: string;
  excerpt?: string | null;
  tags: string[];
  heroImageUrl?: string | null;
  publishedAt?: string | null;
  readingMinutes?: number;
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

const BlogPost = ({
  data,
  toc,
  readingMinutes = 0,
  relatedPosts = [],
  children,
}: {
  data: Omit<Post, "body">;
  toc: TocItem[];
  readingMinutes?: number;
  relatedPosts?: RelatedPost[];
  children: React.ReactNode;
}) => {
  const router = useRouter();
  const [activeTocId, setActiveTocId] = useState(toc[0]?.id || "");
  const [progress, setProgress] = useState(0);
  const [linkCopied, setLinkCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const tocDesktopRef = useRef<HTMLElement | null>(null);
  const tocMobileRef = useRef<HTMLElement | null>(null);
  const tocMobileDetailsRef = useRef<HTMLDetailsElement | null>(null);
  const articleBodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setShareUrl(window.location.href);
  }, [data.slug]);

  // Enhance <pre> code blocks with language label + Copy button
  useEffect(() => {
    const container = articleBodyRef.current;
    if (!container) return;

    const cleanups: (() => void)[] = [];
    const pres = Array.from(container.querySelectorAll("pre"));

    for (const pre of pres) {
      if (pre.querySelector(".code-pre-toolbar")) continue;
      pre.classList.add("code-block-pre");

      const codeEl = pre.querySelector("code");
      const lang =
        pre.getAttribute("data-language") ||
        codeEl?.className.match(/language-([a-z0-9_-]+)/i)?.[1] ||
        "";

      const toolbar = document.createElement("div");
      toolbar.className = "code-pre-toolbar";

      const langLabel = document.createElement("span");
      langLabel.className = "code-pre-lang";
      langLabel.textContent = lang ? lang.toUpperCase() : "CODE";
      toolbar.appendChild(langLabel);

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "code-copy-btn";
      copyBtn.textContent = "Copy";
      copyBtn.setAttribute("aria-label", "Copy code snippet");

      let resetTimer: ReturnType<typeof setTimeout> | null = null;
      const handleCopy = async () => {
        const text = codeEl?.textContent || pre.textContent || "";
        try {
          await navigator.clipboard.writeText(text);
          copyBtn.textContent = "Copied!";
          copyBtn.dataset.copied = "true";
          if (resetTimer) clearTimeout(resetTimer);
          resetTimer = setTimeout(() => {
            copyBtn.textContent = "Copy";
            delete copyBtn.dataset.copied;
          }, 1600);
        } catch {
          copyBtn.textContent = "Failed";
        }
      };

      copyBtn.addEventListener("click", handleCopy);
      toolbar.appendChild(copyBtn);
      pre.insertBefore(toolbar, pre.firstChild);

      cleanups.push(() => {
        if (resetTimer) clearTimeout(resetTimer);
        copyBtn.removeEventListener("click", handleCopy);
        toolbar.remove();
      });
    }

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [children]);

  useEffect(() => {
    const updateProgress = () => {
      const el = articleBodyRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = Math.max(1, el.offsetHeight - window.innerHeight * 0.55);
      const passed = Math.min(total, Math.max(0, -rect.top + window.innerHeight * 0.25));
      setProgress(Math.round((passed / total) * 100));
    };

    if (!toc.length) {
      updateProgress();
      window.addEventListener("scroll", updateProgress, { passive: true });
      return () => window.removeEventListener("scroll", updateProgress);
    }

    const headings = toc
      .map((item) => document.getElementById(item.id))
      .filter((h): h is HTMLElement => Boolean(h));

    if (!headings.length) {
      updateProgress();
      window.addEventListener("scroll", updateProgress, { passive: true });
      return () => window.removeEventListener("scroll", updateProgress);
    }

    const headerHeight = Math.round(
      document.querySelector("header")?.getBoundingClientRect().height || 80,
    );
    const activationOffset = headerHeight + 24;
    const visibleIds = new Set<string>();

    const resolveActiveHeading = () => {
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
      if (nearBottom) {
        setActiveTocId(headings[headings.length - 1].id);
        return;
      }

      const firstVisible = headings.find((heading) => visibleIds.has(heading.id));
      if (firstVisible) {
        setActiveTocId(firstVisible.id);
        return;
      }

      let currentId = headings[0].id;
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top <= activationOffset + 12) {
          currentId = heading.id;
        } else {
          break;
        }
      }
      setActiveTocId(currentId);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            visibleIds.add(entry.target.id);
          } else {
            visibleIds.delete(entry.target.id);
          }
        }
        resolveActiveHeading();
      },
      {
        rootMargin: `-${activationOffset}px 0px -65% 0px`,
        threshold: 0,
      },
    );

    headings.forEach((heading) => observer.observe(heading));

    const handleScroll = () => {
      updateProgress();
      resolveActiveHeading();
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", handleScroll);
    };
  }, [toc]);

  useEffect(() => {
    if (!activeTocId) return;
    const scrollIntoView = (container: HTMLElement | null) => {
      if (!container) return;
      const active = container.querySelector<HTMLElement>(
        `[data-toc-id="${activeTocId}"][aria-current="location"]`,
      );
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
      const offset = header ? header.getBoundingClientRect().height + 24 : 120;
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top, behavior: "smooth" });
      setActiveTocId(id);
    };

    if (tocMobileDetailsRef.current?.open) {
      tocMobileDetailsRef.current.open = false;
      setTimeout(scrollToTarget, 80);
      return;
    }

    scrollToTarget();
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const renderTocLinks = (refObj: React.RefObject<HTMLElement | null>, maxHeightClass: string) => (
    <nav
      ref={refObj}
      aria-label="On this page"
      className={`mt-3 space-y-1 text-sm pr-1 border-l-2 border-border/60 ${maxHeightClass}`}
    >
      {toc.map((item) => {
        const isActive = activeTocId === item.id;
        return (
          <a
            key={item.id}
            href={`#${item.id}`}
            onClick={handleTocClick(item.id)}
            data-toc-id={item.id}
            aria-current={isActive ? "location" : undefined}
            className={`-ml-[2px] block border-l-[3px] py-1.5 pr-2.5 leading-snug rounded-r-md transition-colors hover:text-primary ${
              item.level === 3 ? "pl-5 text-[13px]" : "pl-3"
            } ${
              isActive
                ? "border-primary bg-primary/10 text-primary font-semibold"
                : item.level === 3
                  ? "border-transparent text-foreground/75"
                  : "border-transparent text-foreground/90"
            }`}
          >
            {item.text}
          </a>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-background">
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-[55] h-[3px] bg-transparent pointer-events-none"
      >
        <div
          className="h-full bg-primary transition-[width] duration-150 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      <Header />
      <main className="pt-24 sm:pt-28 pb-16 sm:pb-20">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="mx-auto w-full max-w-6xl">
            <div className={toc.length > 0 ? "grid gap-10 lg:grid-cols-[250px_minmax(0,1fr)]" : "block"}>
              {toc.length > 0 && (
                <aside className="hidden lg:block">
                  <div className="sticky top-28 max-h-[72vh] overflow-y-auto rounded-2xl border border-border/70 bg-card/85 p-5 shadow-card">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      On this page
                    </p>
                    {renderTocLinks(tocDesktopRef, "")}
                  </div>
                </aside>
              )}

              <div className="min-w-0">
                <div className="mx-auto w-full max-w-3xl">
                  <div className="mb-6">
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      onClick={() => {
                        if (window.history.length > 1) router.back();
                        else router.push("/blog");
                      }}
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Back
                    </Button>
                  </div>

                  {data && (
                    <>
                      <header className="space-y-4 pb-8 mb-8 border-b border-border/70">
                        <div className="flex items-center gap-2.5 flex-wrap">
                          {data.tags.map((tag) => (
                            <Badge key={tag} variant="outline" className="uppercase text-[11px] tracking-wider">
                              {tag}
                            </Badge>
                          ))}
                          {data.publishedAt && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Calendar className="h-3.5 w-3.5" />
                              {formatDate(data.publishedAt)}
                            </span>
                          )}
                          {readingMinutes > 0 && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                              <Clock className="h-3.5 w-3.5" />
                              {readingMinutes} min read
                            </span>
                          )}
                        </div>
                        <h1 className="font-display text-3xl sm:text-4xl md:text-5xl font-semibold leading-[1.12] tracking-tight text-foreground">
                          {data.title}
                        </h1>
                        {data.excerpt && (
                          <p className="text-base sm:text-lg leading-relaxed text-muted-foreground">
                            {data.excerpt}
                          </p>
                        )}
                        {data.heroImageUrl && (
                          <div className="pt-2">
                            <div className="overflow-hidden rounded-2xl border border-border/70 bg-muted/30 shadow-card">
                              <img
                                src={data.heroImageUrl}
                                alt={data.title}
                                className="w-full max-h-[420px] object-cover"
                              />
                            </div>
                          </div>
                        )}
                      </header>

                      {toc.length > 0 && (
                        <details
                          ref={tocMobileDetailsRef}
                          className="lg:hidden mb-8 rounded-2xl border border-border/70 bg-card/85 p-4 shadow-card group"
                        >
                          <summary className="cursor-pointer list-none flex items-center justify-between text-sm font-semibold text-foreground">
                            <span>On this page</span>
                            <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-open:rotate-180" />
                          </summary>
                          {renderTocLinks(tocMobileRef, "max-h-56 overflow-y-auto")}
                        </details>
                      )}

                      <div ref={articleBodyRef} className="prose prose-lg max-w-none text-foreground reading">
                        {children}
                      </div>

                      {/* Share & Author Card */}
                      <section className="mt-12 pt-8 border-t border-border/70 space-y-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
                            <Share2 className="h-4 w-4 text-primary" />
                            Share this article
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="gap-1.5"
                              onClick={() => void handleCopyShareLink()}
                            >
                              {linkCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                              {linkCopied ? "Link copied" : "Copy link"}
                            </Button>
                            {shareUrl && (
                              <>
                                <Button variant="outline" size="sm" asChild>
                                  <a
                                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(data.title)}&url=${encodeURIComponent(shareUrl)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    Share on X
                                  </a>
                                </Button>
                                <Button variant="outline" size="sm" asChild>
                                  <a
                                    href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    LinkedIn
                                  </a>
                                </Button>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="rounded-2xl border border-border/70 bg-card/80 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div className="space-y-1.5">
                            <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                              Written by
                            </p>
                            <h2 className="font-display text-lg font-semibold text-foreground">Nhan Ho</h2>
                            <p className="text-sm text-muted-foreground max-w-xl">
                              Martech & Automation Engineer — building CRM pipelines, email systems, and scalable web workflows.
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <Button variant="outline" size="sm" asChild>
                              <Link href="/#about">About me</Link>
                            </Button>
                            <Button size="sm" asChild>
                              <Link href="/projects">View projects</Link>
                            </Button>
                          </div>
                        </div>
                      </section>

                      {/* Related Posts */}
                      {relatedPosts.length > 0 && (
                        <section className="mt-12 pt-8 border-t border-border/70">
                          <div className="flex items-center justify-between gap-3 mb-5">
                            <h2 className="font-display text-xl sm:text-2xl font-semibold text-foreground">
                              Related articles
                            </h2>
                            <Link
                              href="/blog"
                              className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                            >
                              All articles
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            {relatedPosts.map((item) => (
                              <Link
                                key={item.id}
                                href={`/blog/${item.slug}`}
                                className="group flex flex-col rounded-xl border border-border/70 bg-card/70 p-4 hover:border-primary/40 hover:shadow-card transition-all"
                              >
                                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground mb-2">
                                  <span>{formatDate(item.publishedAt) || "Article"}</span>
                                  {item.readingMinutes ? <span>{item.readingMinutes} min read</span> : null}
                                </div>
                                <h3 className="font-display text-base font-semibold leading-snug text-foreground group-hover:text-primary transition-colors line-clamp-2 mb-1.5">
                                  {item.title}
                                </h3>
                                {item.excerpt && (
                                  <p className="text-xs text-muted-foreground line-clamp-2 mt-auto">
                                    {item.excerpt}
                                  </p>
                                )}
                              </Link>
                            ))}
                          </div>
                        </section>
                      )}

                      <div className="mt-10 pt-6 border-t border-border/50 flex flex-wrap items-center justify-between gap-4 text-sm">
                        <Link
                          href="/blog"
                          className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                        >
                          <ArrowLeft className="h-4 w-4" />
                          More articles
                        </Link>
                        <Link
                          href="/#contact"
                          className="text-muted-foreground hover:text-primary transition-colors"
                        >
                          Want to discuss this topic? Get in touch →
                        </Link>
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
