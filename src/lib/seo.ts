import type { Metadata } from "next";

export const SITE_NAME = "Nhan Ho";
export const AUTHOR_NAME = "Nhan Ho";
export const SITE_LOCALE = "en_US";
export const FEED_PATH = "/feed.xml";
/** RSS discovery link. Metadata merges shallowly, so every page that sets alternates repeats it. */
export const feedAlternates = { "application/rss+xml": [{ url: FEED_PATH, title: `${SITE_NAME} — Insights` }] };
/** Copy shared by a page's metadata, JSON-LD and generated share image. */
export const PAGES = {
  blog: {
    kicker: "Insights",
    title: "Email Marketing, CRM & Automation Guides",
    description:
      "Practical guides on email marketing, CRM systems, n8n automation and software engineering for marketers and growing businesses.",
  },
  projects: {
    kicker: "Selected work",
    title: "Projects: Marketing Automation & Growth Systems",
    description:
      "Selected marketing operations projects: email infrastructure, CRM, n8n automation and growth systems built for marketing and revenue teams.",
  },
} as const;

/** Generated 1200×630 share images (see src/app/og). */
export const ogImagePath = {
  page: (page: "home" | "blog" | "projects") => `/og/${page}`,
  // ?v= changes with the post, so social networks fetch the new image after an edit.
  post: (slug: string, version?: string | null) =>
    `/og/post/${encodeURIComponent(slug)}` + (version ? `?v=${Date.parse(version) || encodeURIComponent(version)}` : ""),
  tag: (slug: string) => `/og/tag/${encodeURIComponent(slug)}`,
};

export const DEFAULT_OG_IMAGE = ogImagePath.page("home");

/** Google truncates meta descriptions at roughly 155–160 characters. */
const DESCRIPTION_LIMIT = 160;

/**
 * Public origin of the site. SITE_URL should be set; on Vercel a missing one
 * falls back to the project's production domain, never to localhost, so
 * canonical URLs and the sitemap cannot point at a machine nobody can reach.
 */
export const getSiteUrl = () =>
  (
    process.env.SITE_URL ||
    process.env.VITE_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL : "") ||
    "http://localhost:3000"
  ).replace(/\/$/, "");
export const toAbsoluteUrl = (path: string) => new URL(path, getSiteUrl()).href;

/**
 * Whether search engines may index this deployment. Set SITE_NOINDEX=true on a
 * staging server; Vercel preview deployments are never indexed.
 */
export const isIndexable = () =>
  !/^(1|true|yes)$/i.test(process.env.SITE_NOINDEX || "") &&
  (!process.env.VERCEL_ENV || process.env.VERCEL_ENV === "production");

/** One line of plain text, cut at a word boundary to fit a meta description. */
export function toDescription(text: string | null | undefined, limit = DESCRIPTION_LIMIT): string {
  const clean = (text || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  if (clean.length <= limit) return clean;
  const cut = clean.slice(0, limit - 1);
  const space = cut.lastIndexOf(" ");
  return (space > limit * 0.6 ? cut.slice(0, space) : cut).replace(/[\s.,;:!?–—-]+$/, "") + "…";
}

/** "Title | Nhan Ho", without repeating the brand when the title has it already. */
export const withBrand = (title: string, brand = SITE_NAME) =>
  title.toLowerCase().includes(brand.toLowerCase()) ? title : `${title} | ${brand}`;

type MetadataInput = {
  /** Page title; the brand is appended unless it is already in it. */
  title: string;
  /** Use the title exactly as given, e.g. an SEO title written in the editor. */
  exactTitle?: boolean;
  description?: string | null;
  /** Path of the page, such as /blog/my-post. */
  path: string;
  image?: string | null;
  imageAlt?: string;
  /** An absolute URL that overrides the page's own URL as canonical. */
  canonical?: string | null;
  brand?: string;
  article?: {
    publishedTime?: string | null;
    modifiedTime?: string | null;
    tags?: string[];
  };
};

export function metadataFor({ title, exactTitle, description, path, image, imageAlt, canonical, brand, article }: MetadataInput): Metadata {
  const fullTitle = exactTitle ? title : withBrand(title, brand);
  const desc = toDescription(description) || undefined;
  const url = canonical || toAbsoluteUrl(path);
  const src = image || DEFAULT_OG_IMAGE;
  // Generated cards have a known size; uploaded images are left for crawlers to measure.
  const size = src.startsWith("/og/") ? { width: 1200, height: 630 } : {};
  const images = [{ url: toAbsoluteUrl(src), alt: imageAlt || title, ...size }];
  return {
    // absolute: the layout's title template must not add the brand again.
    title: { absolute: fullTitle },
    description: desc,
    alternates: { canonical: url, types: feedAlternates },
    openGraph: {
      title: fullTitle,
      description: desc,
      url,
      siteName: brand || SITE_NAME,
      locale: SITE_LOCALE,
      images,
      ...(article
        ? {
            type: "article",
            publishedTime: article.publishedTime ?? undefined,
            modifiedTime: article.modifiedTime ?? article.publishedTime ?? undefined,
            authors: [toAbsoluteUrl("/")],
            tags: article.tags?.length ? article.tags : undefined,
          }
        : { type: "website" }),
    },
    twitter: { card: "summary_large_image", title: fullTitle, description: desc, images: images.map((i) => i.url) },
  };
}

// ---------------------------------------------------------------------------
// Structured data (schema.org JSON-LD)
// ---------------------------------------------------------------------------

export const personId = () => toAbsoluteUrl("/#person");
export const websiteId = () => toAbsoluteUrl("/#website");

const SOCIAL_HOSTS =
  /(^|\.)(linkedin\.com|github\.com|x\.com|twitter\.com|facebook\.com|instagram\.com|youtube\.com|tiktok\.com|threads\.net|medium\.com|substack\.com|behance\.net|dribbble\.com|upwork\.com)$/i;

/** Profile links (LinkedIn, GitHub…) among the site's menu and footer links. */
export function socialProfiles(links: { href?: string }[]): string[] {
  const urls = links
    .map(({ href }) => {
      if (!href) return null;
      try {
        const url = new URL(href);
        return /^https?:$/.test(url.protocol) && SOCIAL_HOSTS.test(url.hostname) ? url.href : null;
      } catch {
        return null;
      }
    })
    .filter((url): url is string => Boolean(url));
  return [...new Set(urls)];
}

export function personSchema(input: {
  name: string;
  jobTitle?: string;
  description?: string;
  image?: string | null;
  sameAs?: string[];
  knowsAbout?: string[];
}) {
  return {
    "@type": "Person",
    "@id": personId(),
    name: input.name,
    url: toAbsoluteUrl("/"),
    jobTitle: input.jobTitle || undefined,
    description: toDescription(input.description, 300) || undefined,
    image: input.image ? toAbsoluteUrl(input.image) : undefined,
    sameAs: input.sameAs?.length ? input.sameAs : undefined,
    knowsAbout: input.knowsAbout?.length ? input.knowsAbout : undefined,
  };
}

export function websiteSchema(input: { name: string; description?: string }) {
  return {
    "@type": "WebSite",
    "@id": websiteId(),
    name: input.name,
    url: toAbsoluteUrl("/"),
    description: toDescription(input.description) || undefined,
    inLanguage: "en",
    publisher: { "@id": personId() },
  };
}

/** The home page as a profile of the person (Google's ProfilePage). */
export function profilePageSchema(input: { name: string; dateModified?: string | null }) {
  return {
    "@type": "ProfilePage",
    "@id": toAbsoluteUrl("/#profile"),
    url: toAbsoluteUrl("/"),
    name: input.name,
    isPartOf: { "@id": websiteId() },
    mainEntity: { "@id": personId() },
    dateModified: input.dateModified || undefined,
  };
}

export function breadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: toAbsoluteUrl(item.path),
    })),
  };
}

/** Several schema.org nodes in one JSON-LD script. */
export const graph = (...nodes: object[]) => ({ "@context": "https://schema.org", "@graph": nodes });
