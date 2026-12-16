"use client";
import { Geist_Mono } from "next/font/google";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Link2 } from "lucide-react";
import type { TocItem } from "@/lib/render-post";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { tagPath } from "@/lib/tags";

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

const CODE_LANG_LABELS: Record<string, string> = {
  txt: "TEXT",
  text: "TEXT",
  plaintext: "TEXT",
  ts: "TYPESCRIPT",
  tsx: "TSX",
  js: "JAVASCRIPT",
  jsx: "JSX",
  sh: "SHELL",
  bash: "BASH",
  zsh: "SHELL",
  yml: "YAML",
  yaml: "YAML",
  json: "JSON",
  sql: "SQL",
  html: "HTML",
  css: "CSS",
  py: "PYTHON",
  python: "PYTHON",
};

const formatDate = (value?: string | null) => {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

function LinkedInIcon() {
  return (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
      <path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3C4.14 3 3.25 3.89 3.25 5C3.25 6.1 4.14 7 5.25 7C6.35 7 7.25 6.1 7.25 5C7.25 3.89 6.35 3 5.25 3ZM20.44 13.02C20.44 9.88 18.76 8.22 16.22 8.22C14.27 8.22 13.4 9.29 12.91 10.05V8.5H9.54C9.58 9.48 9.54 19.5 9.54 19.5H12.91V13.36C12.91 13.03 12.94 12.71 13.04 12.47C13.3 11.82 13.9 11.15 14.91 11.15C16.23 11.15 16.82 12.15 16.82 13.63V19.5H20.19L20.44 13.02Z" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function TocTitle({ count }: { count?: number }) {
  return (
    <span className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-foreground/80">
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" className="text-primary">
        <path d="M2 2.5h8M2 6h4.5M2 9.5h8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
      On this page
      {typeof count === "number" && (
        <span className="text-muted-foreground/70 font-normal">({count})</span>
      )}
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
  const toc = useMemo(
    () => allHeadings.filter((item) => item.level === 2 || item.level === 3),
    [allHeadings],
  );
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
      const rawLang = (
        pre.getAttribute("data-language") ||
        codeEl?.className.match(/language-([a-z0-9_-]+)/i)?.[1] ||
        ""
      ).toLowerCase();

      const toolbar = document.createElement("div");
      toolbar.className = "code-pre-toolbar";

      const langLabel = document.createElement("span");
      langLabel.className = "code-pre-lang";
      langLabel.textContent = rawLang ? CODE_LANG_LABELS[rawLang] || rawLang.toUpperCase() : "CODE";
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
          copyBtn.textContent = "Copied";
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
        pre.classList.remove("code-block-pre");
      });
    }

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, [children]);

  // Enhance h2/h3 headings with subtle copyable anchor links
  useEffect(() => {
    const container = articleBodyRef.current;
    if (!container) return;

    const cleanups: (() => void)[] = [];
    const headings = Array.from(container.querySelectorAll<HTMLElement>("h2[id], h3[id]"));

    for (const heading of headings) {
      if (heading.querySelector(".heading-anchor")) continue;
      const id = heading.id;
      const label = heading.textContent?.trim() || id;

      const anchor = document.createElement("a");
      anchor.href = `#${id}`;
      anchor.className = "heading-anchor";
      anchor.textContent = "#";
      anchor.setAttribute("aria-label", `Copy link to section: ${label}`);
      anchor.title = "Copy section link";

      let resetTimer: ReturnType<typeof setTimeout> | null = null;
      const handleClick = async (event: MouseEvent) => {
        event.preventDefault();
        const headerHeight = document.querySelector("header")?.getBoundingClientRect().height || 80;
        const top = heading.getBoundingClientRect().top + window.scrollY - (headerHeight + 24);
        window.scrollTo({ top, behavior: "smooth" });
        window.history.replaceState(null, "", `#${id}`);
        setActiveTocId(id);
        try {
          const url = `${window.location.origin}${window.location.pathname}#${id}`;
          await navigator.clipboard.writeText(url);
          anchor.textContent = "✓";
          anchor.dataset.copied = "true";
          if (resetTimer) clearTimeout(resetTimer);
          resetTimer = setTimeout(() => {
            anchor.textContent = "#";
            delete anchor.dataset.copied;
          }, 1400);
        } catch {
          // Clipboard access is optional
        }
      };

      anchor.addEventListener("click", handleClick);
      heading.appendChild(anchor);

      cleanups.push(() => {
        if (resetTimer) clearTimeout(resetTimer);
        anchor.removeEventListener("click", handleClick);
        anchor.remove();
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

    const resolveActiveHeading = () => {
      const nearBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40;
      if (nearBottom) {
        setActiveTocId(headings[headings.length - 1].id);
        return;
      }

      let currentId = headings[0].id;
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top <= activationOffset + 16) {
          currentId = heading.id;
        } else {
          break;
        }
      }
      setActiveTocId(currentId);
    };

    const observer = new IntersectionObserver(
      () => {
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
      window.history.replaceState(null, "", `#${id}`);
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
      className={`mt-3 border-l border-border/80 pr-1 ${maxHeightClass}`}
    >
      {toc.map((item) => {
        const isActive = activeTocId === item.id;
        const isSub = item.level === 3;
        return (
          <a
            key={item.id}
            href={`#${item.id}`}
            onClick={handleTocClick(item.id)}
            data-toc-id={item.id}
            aria-current={isActive ? "location" : undefined}
            className={`-ml-px flex min-h-[40px] lg:min-h-0 items-center border-l-2 py-2 lg:py-1.5 transition-colors [overflow-wrap:anywhere] ${
              isSub ? "pl-6 text-[12.5px] leading-5" : "pl-3.5 text-[13px] leading-5"
            } ${
              isActive
                ? "border-primary text-primary font-medium"
                : isSub
                  ? "border-transparent text-muted-foreground/80 hover:border-border hover:text-foreground"
                  : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
            }`}
          >
            {item.text}
          </a>
        );
      })}
    </nav>
  );

  const shareBtnClass =
    "grid size-11 sm:size-9 place-items-center rounded-full border border-border/80 bg-card/80 text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary";

  return (
    <div className="public-site min-h-screen bg-background">
      <div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 z-[55] h-[2.5px] bg-transparent pointer-events-none"
      >
        <div
          className="h-full bg-primary transition-[width] duration-150 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      <Header />
      <main className={`${mono.variable} mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-5 pt-28 lg:pt-32 pb-20`}>
        <header className="border-b border-border/80 pb-8 lg:pb-11 mb-8 lg:mb-12 max-lg:max-w-[680px] max-lg:mx-auto">
          <Link
            href="/blog"
            className="group inline-flex min-h-[44px] items-center gap-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="grid size-6 place-items-center rounded-full border border-border/80 bg-card text-foreground transition-colors group-hover:border-primary/50 group-hover:text-primary">
              <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
            </span>
            All articles
          </Link>

          <div className="mt-7 lg:mt-10 flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-[11px] sm:text-xs uppercase tracking-[0.1em] text-muted-foreground">
            <span aria-hidden="true" className="hidden sm:inline-block h-[2px] w-6 bg-primary shrink-0" />
            <span className="font-semibold text-primary">
              {data.tags.length
                ? data.tags.map((name, i) => (
                    <span key={name}>
                      {i > 0 && " · "}
                      <Link href={tagPath(name)} className="hover:underline underline-offset-4">
                        {name}
                      </Link>
                    </span>
                  ))
                : "Field notes"}
            </span>
            {data.publishedAt && (
              <>
                <span aria-hidden="true" className="text-border">/</span>
                <time dateTime={data.publishedAt}>{formatDate(data.publishedAt)}</time>
              </>
            )}
            {readingMinutes > 0 && (
              <>
                <span aria-hidden="true" className="text-border">/</span>
                <span>{readingMinutes} min read</span>
              </>
            )}
          </div>

          <h1 className="mt-4 lg:mt-5 max-w-[840px] text-[30px] sm:text-[42px] lg:text-[48px] font-semibold leading-[1.1] tracking-[-0.045em] text-foreground [text-wrap:balance]">
            {data.title}
          </h1>

          {data.excerpt && (
            <p className="mt-4 lg:mt-5 max-w-[680px] text-[16.5px] sm:text-[18px] lg:text-[19px] leading-[1.65] text-muted-foreground">
              {data.excerpt}
            </p>
          )}
        </header>

        <div className="grid grid-cols-1 gap-y-7 max-lg:max-w-[680px] max-lg:mx-auto lg:grid-cols-[16%_minmax(0,1fr)_19.25%] lg:gap-x-[clamp(24px,calc(16vw-140.8px),64px)] lg:items-start">
          <aside className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-border/60 lg:block lg:pb-0 lg:border-b-0 lg:sticky lg:top-28">
            <Link href="/#about" className="group flex items-center gap-3 text-sm">
              <img
                src="/profile_image.jpg"
                alt="Nhan Ho"
                width={44}
                height={44}
                className="size-11 rounded-full object-cover ring-1 ring-border/80 transition-all group-hover:ring-primary/50"
              />
              <span className="leading-tight">
                <span className="block font-semibold text-foreground transition-colors group-hover:text-primary">
                  Nhan Ho
                </span>
                <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                  Martech &amp; Automation
                </span>
              </span>
            </Link>

            <div className="hidden lg:block my-6 h-px bg-border/65" aria-hidden="true" />

            <div>
              <p className="hidden lg:block mb-3 font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Share article
              </p>
              <div className="flex items-center gap-2">
                <a
                  aria-label="Share on LinkedIn"
                  title="Share on LinkedIn"
                  className={shareBtnClass}
                  target="_blank"
                  rel="noreferrer"
                  href={
                    shareUrl
                      ? `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(shareUrl)}`
                      : "#"
                  }
                  onClick={(e) => {
                    if (!shareUrl) e.preventDefault();
                  }}
                >
                  <LinkedInIcon />
                </a>
                <a
                  aria-label="Share on X"
                  title="Share on X"
                  className={shareBtnClass}
                  target="_blank"
                  rel="noreferrer"
                  href={
                    shareUrl
                      ? `https://twitter.com/intent/tweet?text=${encodeURIComponent(data.title)}&url=${encodeURIComponent(shareUrl)}`
                      : "#"
                  }
                  onClick={(e) => {
                    if (!shareUrl) e.preventDefault();
                  }}
                >
                  <XIcon />
                </a>
                <button
                  type="button"
                  aria-label={linkCopied ? "Link copied" : "Copy article link"}
                  title={linkCopied ? "Copied!" : "Copy link"}
                  onClick={handleCopyShareLink}
                  className={`${shareBtnClass} ${
                    linkCopied ? "border-primary/60 text-primary bg-primary/10" : ""
                  }`}
                >
                  {linkCopied ? <Check size={15} /> : <Link2 size={15} />}
                </button>
              </div>
              {linkCopied && (
                <p className="hidden lg:block mt-2 font-mono text-[11px] text-primary">
                  Link copied
                </p>
              )}
            </div>
          </aside>

          {toc.length > 0 && (
            <details
              ref={tocMobileDetailsRef}
              className="lg:hidden group rounded-xl border border-border/80 bg-card/85 px-4"
            >
              <summary className="cursor-pointer list-none flex min-h-[48px] items-center justify-between py-2.5 [&::-webkit-details-marker]:hidden">
                <TocTitle count={toc.length} />
                <ChevronDown className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              {renderTocLinks(tocMobileRef, "max-h-[60dvh] overflow-y-auto mb-3")}
            </details>
          )}

          <article ref={galleryRef} className="post-content min-w-0">
            {data.heroImageUrl && (
              <figure className="mb-8 lg:mb-10">
                <img
                  src={data.heroImageUrl}
                  alt={data.title}
                  fetchPriority="high"
                  className="w-full h-auto rounded-2xl border border-border/75 shadow-card"
                />
              </figure>
            )}
            <div ref={articleBodyRef} className="prose max-w-none reading">
              {children}
            </div>
          </article>

          {toc.length > 0 && (
            <aside className="hidden lg:block sticky top-28">
              <div className="flex items-center justify-between gap-2">
                <TocTitle />
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground/80">
                  {progress}%
                </span>
              </div>
              {renderTocLinks(tocDesktopRef, "max-h-[calc(100dvh-11rem)] overflow-y-auto [scrollbar-width:thin]")}
            </aside>
          )}
        </div>

        {/* Related Posts */}
        {relatedPosts.length > 0 && (
          <section className="mt-16 lg:mt-20 pt-10 lg:pt-12 border-t border-border/80">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-6 lg:mb-8">
              <div>
                <p className="kicker mb-2">Continue reading</p>
                <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-[-0.035em] text-foreground">
                  Related articles
                </h2>
              </div>
              <Link
                href="/blog"
                className="group inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-primary hover:underline underline-offset-4"
              >
                All articles
                <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {relatedPosts.map((item, idx) => (
                <Link
                  key={item.id}
                  href={`/blog/${item.slug}`}
                  className="group flex flex-col rounded-2xl border border-border/80 bg-card p-5 transition-[border-color,box-shadow] hover:border-primary/45 hover:shadow-card"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.06em] text-muted-foreground mb-3">
                    <span className="font-semibold text-primary">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="truncate">
                      {item.tags[0] || formatDate(item.publishedAt) || "Article"}
                      {item.readingMinutes ? ` · ${item.readingMinutes}m` : ""}
                    </span>
                  </div>
                  <h3 className="font-display text-base sm:text-lg font-semibold leading-snug tracking-[-0.02em] text-foreground group-hover:text-primary transition-colors line-clamp-2 mb-2">
                    {item.title}
                  </h3>
                  {item.excerpt && (
                    <p className="text-sm leading-relaxed text-muted-foreground line-clamp-2 mb-4">
                      {item.excerpt}
                    </p>
                  )}
                  <span className="mt-auto pt-3 border-t border-border/50 inline-flex items-center gap-1.5 text-xs font-semibold text-primary group-hover:gap-2.5 transition-all">
                    Read article
                    <ArrowRight className="size-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="mt-12 pt-6 border-t border-border/60 flex flex-wrap items-center justify-between gap-3 sm:gap-4 sm:pr-16 text-sm">
          <Link
            href="/blog"
            className="group inline-flex min-h-[44px] items-center gap-1.5 font-medium text-primary hover:underline underline-offset-4"
          >
            <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" />
            More articles
          </Link>
          <Link
            href="/#contact"
            className="group inline-flex min-h-[44px] items-center gap-1.5 text-muted-foreground hover:text-primary transition-colors"
          >
            Want to discuss this topic? Get in touch
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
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
