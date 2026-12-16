import Link from "next/link";
import Header from "@/components/Header";
import StoryDirector from "./StoryDirector";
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
    contact: <Contact copy={a} preview={preview} />,
  };
  return (
    <div
      className="landing public-site min-h-screen bg-background"
      data-static={!d.motion}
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
