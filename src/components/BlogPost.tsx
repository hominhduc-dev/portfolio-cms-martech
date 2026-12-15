"use client";
import { Geist_Mono } from "next/font/google";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Link2 } from "lucide-react";
import type { TocItem } from "@/lib/render-post";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

const mono = Geist_Mono({ subsets: ["latin"], variable: "--article-mono" });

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

function TocTitle() {
  return (
    <span className="flex items-center gap-2 text-sm font-semibold text-foreground/85">
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none">
        <path d="M2 2.5h8M2 6h3.5M2 9.5h8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      On this page
    </span>
  );
}

const BlogPost = ({
  data,
  toc: allHeadings,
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
  const toc = useMemo(() => allHeadings.filter((item) => item.level === 2), [allHeadings]);
  const [activeTocId, setActiveTocId] = useState(toc[0]?.id || "");
  const [progress, setProgress] = useState(0);
  const [linkCopied, setLinkCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const tocDesktopRef = useRef<HTMLElement | null>(null);
  const tocMobileRef = useRef<HTMLElement | null>(null);
  const tocMobileDetailsRef = useRef<HTMLDetailsElement | null>(null);
  const galleryRef = useRef<HTMLElement>(null);
  const viewerRef = useRef<HTMLDialogElement>(null);
  const articleBodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setShareUrl(window.location.href);
  }, [data.slug]);

  useEffect(() => {
    const article = galleryRef.current;
    const dialog = viewerRef.current;
    const preview = dialog?.querySelector("img");
    if (!article || !dialog || !preview) return;

    const images = Array.from(article.querySelectorAll("img")).filter(
      (image) => !image.closest("a, button"),
    );
    const open = (event: Event) => {
      const image = event.currentTarget as HTMLImageElement;
      preview.src = image.currentSrc || image.src;
      preview.alt = image.alt;
      dialog.showModal();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        open(event);
      }
    };
    for (const image of images) {
      image.tabIndex = 0;
      image.setAttribute("role", "button");
      image.setAttribute("aria-label", image.alt ? "Enlarge image: " + image.alt : "Enlarge image");
      image.addEventListener("click", open);
      image.addEventListener("keydown", onKey);
    }
    return () => {
      for (const image of images) {
        image.removeEventListener("click", open);
        image.removeEventListener("keydown", onKey);
        image.removeAttribute("tabindex");
        image.removeAttribute("role");
        image.removeAttribute("aria-label");
      }
    };
  }, [children, data.heroImageUrl]);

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
      const bounds = container.getBoundingClientRect();
      const item = active.getBoundingClientRect();
      if (item.top < bounds.top) container.scrollTop += item.top - bounds.top;
      else if (item.bottom > bounds.bottom) container.scrollTop += item.bottom - bounds.bottom;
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
      className={`mt-0.5 text-sm pr-1 ${maxHeightClass}`}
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
            className={`block border-l py-1 pl-4 leading-6 transition-colors [overflow-wrap:anywhere] ${
              isActive
                ? "border-primary text-primary font-medium"
                : "border-foreground/10 text-foreground/65 dark:text-muted-foreground hover:text-foreground dark:hover:text-foreground"
            }`}
          >
            {item.text}
          </a>
        );
      })}
    </nav>
  );

  return (
    <div className="public-site min-h-screen bg-background">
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
      <main className={`${mono.variable} mx-auto max-w-[1280px] px-5 sm:px-6 lg:px-4 pt-28 lg:pt-36 pb-20`}>
        <header className="border-b border-border/70 pb-8 lg:pb-12 mb-6 lg:mb-10 max-lg:max-w-[680px] max-lg:mx-auto">
          <Link href="/blog" className="inline-flex items-center gap-2.5 font-medium text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-[18px] rounded-full bg-foreground text-background p-0.5" />
            All articles
          </Link>
          <div className="mt-8 lg:mt-12 flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs uppercase tracking-wide text-muted-foreground">
            <span className="text-primary">{data.tags.join(" · ") || "Blog"}</span>
            {data.publishedAt && (
              <>
                <span aria-hidden="true" className="text-border">/</span>
                <time dateTime={data.publishedAt}>{formatDate(data.publishedAt)}</time>
              </>
            )}
          </div>
          <h1 className="mt-4 lg:mt-5 max-w-[760px] text-[32px] sm:text-[44px] font-semibold leading-[1.15] tracking-[-0.04em] text-foreground">
            {data.title}
          </h1>
          {readingMinutes > 0 && (
            <p className="mt-5 lg:mt-6 font-mono text-xs uppercase tracking-wide text-muted-foreground">
              {readingMinutes} {readingMinutes === 1 ? "minute" : "minutes"} read
            </p>
          )}
        </header>

        <div className="grid grid-cols-1 gap-y-6 max-lg:max-w-[680px] max-lg:mx-auto lg:grid-cols-[16%_minmax(0,1fr)_19.25%] lg:gap-x-[clamp(24px,calc(16vw-140.8px),64px)] lg:items-start">
          <aside className="flex flex-wrap items-center justify-between gap-5 lg:block lg:sticky lg:top-28">
            <Link href="/#about" className="flex items-center gap-3 text-sm hover:text-primary">
              <img src="/profile_image.jpg" alt="" width={48} height={48} className="size-12 rounded-full object-cover" />
              <span className="font-medium">
                Nhan Ho
                <span className="block font-normal text-muted-foreground">Martech &amp; Automation Engineer</span>
              </span>
            </Link>
            <p className="hidden lg:block mt-7 mb-3 font-mono text-xs uppercase tracking-wide text-muted-foreground">
              Share this article
            </p>
            <div className="flex gap-2 text-muted-foreground [&>*]:grid [&>*]:size-8 [&>*]:place-items-center [&>*]:rounded-full [&>*]:bg-muted [&>*:hover]:text-foreground">
              {shareUrl && (
                <>
                  <a aria-label="Share on LinkedIn" className="font-bold" target="_blank" rel="noreferrer"
                    href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`}>in</a>
                  <a aria-label="Share on X" target="_blank" rel="noreferrer"
                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(data.title)}&url=${encodeURIComponent(shareUrl)}`}>𝕏</a>
                </>
              )}
              <button type="button" aria-label={linkCopied ? "Link copied" : "Copy link"} onClick={handleCopyShareLink}>
                {linkCopied ? <Check size={16} /> : <Link2 size={16} />}
              </button>
            </div>
          </aside>

          {toc.length > 0 && (
            <details ref={tocMobileDetailsRef} className="lg:hidden group">
              <summary className="cursor-pointer list-none flex items-center justify-between text-sm font-semibold">
                <TocTitle />
                <ChevronDown className="size-4 transition-transform group-open:rotate-180" />
              </summary>
              {renderTocLinks(tocMobileRef, "max-h-56 overflow-y-auto")}
            </details>
          )}

          <article ref={galleryRef} className="post-content min-w-0">
            {data.heroImageUrl && (
              <img src={data.heroImageUrl} alt={data.title} className="w-full h-auto rounded-[20px] mb-6 lg:mb-10" />
            )}
            {data.excerpt && <p className="mb-4 lg:mb-5 text-[17px] lg:text-[19px] leading-[1.7] text-muted-foreground">{data.excerpt}</p>}
            <div ref={articleBodyRef} className="prose max-w-none text-foreground reading">
              {children}
            </div>
          </article>

          {toc.length > 0 && (
            <aside className="hidden lg:block sticky top-28">
              <TocTitle />
              {renderTocLinks(tocDesktopRef, "max-h-[calc(100dvh-10rem)] overflow-y-auto")}
            </aside>
          )}
        </div>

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
        <dialog ref={viewerRef} aria-label="Enlarged image" className="post-viewer">
          <button type="button" aria-label="Close image" onClick={() => viewerRef.current?.close()}>
            <img alt="" />
            <span aria-hidden="true">×</span>
          </button>
        </dialog>
      </main>
      <Footer />
    </div>
  );
};

export default BlogPost;
