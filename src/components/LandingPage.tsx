import Link from "next/link";
import { siFacebook, siUpwork, siX } from "simple-icons";
import { Link2 } from "lucide-react";
import Header from "@/components/Header";
import StoryDirector from "./StoryDirector";
import LandingWheelScroll from "./LandingWheelScroll";
import Hero, { Toolkit } from "@/components/Hero";
import About from "@/components/About";
import Services from "@/components/Services";
import Journey from "@/components/Journey";
import CTA from "@/components/CTA";
import Footer from "@/components/Footer";
import Contact from "@/components/Contact";
import { NorthEastArrow } from "@/components/ArrowText";
import type { Landing, Section } from "@/lib/landing";

export type Highlight = { title: string; slug: string };

function channels(hex: string) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)!
    .map((x) => parseInt(x, 16) / 255);
  const hi = Math.max(r, g, b),
    lo = Math.min(r, g, b),
    delta = hi - lo,
    l = (hi + lo) / 2;
  const h =
    delta === 0
      ? 0
      : 60 *
        (hi === r
          ? (g - b) / delta
          : hi === g
            ? (b - r) / delta + 2
            : (r - g) / delta + 4);
  return [
    (h + 360) % 360,
    (delta ? delta / (1 - Math.abs(2 * l - 1)) : 0) * 100 + "%",
    l * 100 + "%",
  ].join(" ");
}

export default function LandingPage({
  data,
  posts,
  preview = false,
}: {
  data: Landing;
  posts: Highlight[];
  preview?: boolean;
}) {
  const { content: a, design: d } = data;
  const showSampleReviews = process.env.NODE_ENV === "development" && !preview && a.clientReviews.length === 0;
  const reviews = showSampleReviews
    ? [
        { name: "Sample client · B2B SaaS", quote: "Our n8n lead enrichment and AI qualification workflow runs reliably every day. Sales only spends time on qualified demos now.", url: "https://www.upwork.com/freelancers/~demo#work-history" },
        { name: "Sample client · E-commerce", quote: "Order and support inquiries are triaged by an AI workflow and synced cleanly to our CRM. That used to take three spreadsheets.", url: "https://x.com/demo/status/1234567890" },
        { name: "Sample client · Agency", quote: "Self-hosted n8n replaced four brittle Zapier accounts and cut our automation bill while giving us real error alerts.", url: "https://www.facebook.com/demo/posts/1234567890" },
      ]
    : a.clientReviews;
  const services = data.services.filter((s) => s.published);
  const journey = data.journey.filter((j) => j.published);
  const shown = d.order.filter(
    (k) =>
      !d.hidden.includes(k) &&
      (k !== "journey" || journey.length) &&
      (k !== "services" || services.length) &&
      (k !== "insights" || posts.length),
  );
  const available = (href: string) =>
    !d.order.some(
      (k) => !shown.includes(k) && (href === "#" + k || href === "/#" + k),
    );
  const link = (href: string) => (available(href) ? href : "");
  const blocks: Record<Section, React.ReactNode> = {
    hero: <Hero copy={a} available={available} />,
    toolkit: <Toolkit data={data} />,
    about: (
      <About
        badge={a.aboutBadge}
        title={a.aboutTitle}
        description={a.aboutDescription}
        role={a.aboutJobTitle}
        photo={a.aboutImageUrl}
        photoAlt={[a.brand, a.aboutJobTitle].filter(Boolean).join(", ")}
        primaryText={a.heroPrimaryText}
        primaryLink={link(a.heroPrimaryLink)}
        secondaryText={a.heroSecondaryText}
        secondaryLink={link(a.heroSecondaryLink)}
      />
    ),
    services: <Services items={services} copy={a} still={!d.motion || d.still.includes("services")} />,
    journey: <Journey items={journey} copy={a} />,
    insights: (
      <section className="notes">
        <div className="story-slot" aria-hidden="true" />
        <span className="kicker">{a.insightsLabel}</span>
        <h2>
          {a.insightsTitle} <em>{a.insightsAccent}</em>
        </h2>
        {posts.slice(0, d.postCount).map((post) => (
          <Link key={post.slug || post.title} href={post.slug ? "/blog/" + post.slug : "/blog"}>
            {post.title}
            <span className="inline-flex items-center">
              <NorthEastArrow className="h-[1.05em] w-[1.05em] align-middle" />
            </span>
          </Link>
        ))}
        <Link href="/blog">{a.articlesText}</Link>
      </section>
    ),
    cta: (
      <CTA
        title={a.ctaTitle}
        subtitle={a.ctaSubtitle}
        primaryText={a.ctaPrimaryText}
        primaryLink={link(a.ctaPrimaryLink)}
        secondaryText={a.ctaSecondaryText}
        secondaryLink={link(a.ctaSecondaryLink)}
      />
    ),
    contact: (
      <>
        <section id="client-reviews" aria-labelledby="client-reviews-title" className="py-16 sm:py-24">
          <div className="container mx-auto max-w-5xl">
            <h2 id="client-reviews-title" className="font-display text-center text-3xl font-semibold md:text-4xl">
              What clients say
            </h2>
            {reviews.length === 0 ? (
              <p className="mt-4 text-center text-muted-foreground">Client reviews will appear here once published.</p>
            ) : (
              <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                {reviews.map((review, index) => {
                  const host = new URL(review.url).hostname.replace(/^www\./, "");
                  const platform = /(^|\.)upwork\.com$/.test(host) ? "Upwork"
                    : /(^|\.)(x|twitter)\.com$/.test(host) ? "X"
                    : /(^|\.)facebook\.com$|^fb\.com$/.test(host) ? "Facebook"
                    : host;
                  const brandIcon = platform === "Upwork" ? siUpwork
                    : platform === "X" ? siX
                    : platform === "Facebook" ? siFacebook
                    : null;
                  const sourceIcon = brandIcon && (
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0 fill-current">
                      <path d={brandIcon.path} />
                    </svg>
                  );
                  return (
                    <figure key={index} className="client-review-card flex flex-col gap-5 rounded-2xl border bg-card p-6">
                      <blockquote className="flex-1 whitespace-pre-wrap break-words leading-relaxed">
                        {review.quote}
                      </blockquote>
                      <figcaption className="flex flex-col items-start gap-2 border-t pt-4">
                        <span className="font-semibold">{review.name}</span>
                        <a href={review.url} target="_blank" rel="noopener noreferrer"
                          className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
                          aria-label={showSampleReviews ? `Sample link on ${platform}` : `View original on ${platform}`}>
                          {sourceIcon ?? <Link2 aria-hidden="true" className="size-4" />}
                        </a>
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            )}
          </div>
        </section>
        <Contact copy={a} preview={preview} />
      </>
    ),
  };
  return (
    <div
      className="landing public-site min-h-screen bg-background"
      data-static={!d.motion}
      data-snap={d.motion && !preview}
      style={
        {
          "--day": channels(d.light),
          "--night": d.dark.toLowerCase() === "#80aaff" ? "var(--public-accent)" : channels(d.dark),
        } as React.CSSProperties
      }
    >
      {d.showHeader && (
        <Header
          brand={a.brand}
          logo={a.logoUrl}
          menu={d.menu.filter((m) => available(m.href))}
          contact={shown.includes("contact") ? a.contactButton : ""}
        />
      )}
      <main className="portfolio">
        {d.motion && !preview && <LandingWheelScroll />}
        {d.motion && shown.includes("hero") && !d.still.includes("hero") && <StoryDirector />}
        {shown.map((key, index) => (
          <div
            key={key}
            data-block={key}
            data-static={d.still.includes(key)}
            id={
              ["about", "contact", "journey", "services"].includes(key)
                ? undefined
                : key
            }
            className={
              index === 0 && d.showHeader && key !== "hero" ? "pt-24" : ""
            }
          >
            {blocks[key]}
          </div>
        ))}
      </main>
      {d.showFooter && (
        <Footer copy={a} links={d.footer.filter((m) => available(m.href))} />
      )}
    </div>
  );
}
