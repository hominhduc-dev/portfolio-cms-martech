"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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

const formatDate = (value?: string | null) => {
  if (!value) return "";
  return new Date(value).toLocaleDateString("en-US", {
    timeZone: "UTC", year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const BlogPost = ({ data, toc, children }: { data: Omit<Post,"body">; toc: TocItem[]; children: React.ReactNode }) => {
  const router = useRouter();
  const [activeTocId, setActiveTocId] = useState("");
  const tocDesktopRef = useRef<HTMLDivElement | null>(null);
  const tocMobileRef = useRef<HTMLDivElement | null>(null);
  const tocMobileDetailsRef = useRef<HTMLDetailsElement | null>(null);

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
  }, [toc]);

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
      
      <Header />
      <main className="pt-24 sm:pt-28 pb-16">
        <div className="container mx-auto px-4 sm:px-6">
          <div className="mx-auto w-full max-w-6xl">
            <div className="grid gap-10 lg:grid-cols-[240px_minmax(0,1fr)]">
              {toc.length > 0 && (
                <aside className="hidden lg:block">
                  <div className="sticky top-28 max-h-[70vh] overflow-y-auto rounded-xl border border-border/60 bg-card dark:bg-primary/10 dark:border-primary/30 dark:ring-1 dark:ring-primary/30 p-5 shadow-card">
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
                    <Button variant="outline" onClick={() => router.back()} size="sm">
                      {"< Back"}
                    </Button>
                  </div>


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
                          className="lg:hidden rounded-xl border border-border/60 bg-card dark:bg-primary/10 dark:border-primary/30 dark:ring-1 dark:ring-primary/30 p-4 shadow-card"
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

                      <div className="prose prose-lg max-w-none text-foreground reading">
                        {children}
                      </div>

                      <div className="mt-10 flex items-center justify-between text-sm text-muted-foreground">
                        <Link href="/blog" className="text-primary hover:underline">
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
