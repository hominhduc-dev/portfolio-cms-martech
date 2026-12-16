import test from "node:test";
import assert from "node:assert/strict";
import { breadcrumbSchema, isIndexable, metadataFor, socialProfiles, toDescription, withBrand } from "../src/lib/seo.ts";
import { escapeXml, renderRss } from "../src/lib/rss.ts";

process.env.SITE_URL = "https://example.com/";

test("descriptions are one plain line cut at a word boundary", () => {
  assert.equal(toDescription("  Hello <b>world</b>\n again "), "Hello world again");
  const long = toDescription("word ".repeat(60));
  assert.ok(long.length <= 160, `length ${long.length}`);
  assert.ok(long.endsWith("word…"));
  assert.equal(toDescription(null), "");
});

test("the brand is appended once", () => {
  assert.equal(withBrand("Projects"), "Projects | Nhan Ho");
  assert.equal(withBrand("About Nhan Ho"), "About Nhan Ho");
});

test("page metadata carries absolute canonical, Open Graph and the feed link", () => {
  const meta = metadataFor({
    title: "My post",
    description: "Text",
    path: "/blog/my-post",
    article: { publishedTime: "2026-01-01T00:00:00.000Z", tags: ["n8n"] },
  });
  assert.deepEqual(meta.title, { absolute: "My post | Nhan Ho" });
  assert.equal(meta.alternates?.canonical, "https://example.com/blog/my-post");
  assert.ok(meta.alternates?.types?.["application/rss+xml"]);
  const og = meta.openGraph as Record<string, unknown>;
  assert.equal(og.type, "article");
  assert.equal(og.modifiedTime, "2026-01-01T00:00:00.000Z");
  assert.deepEqual(og.images, [{ url: "https://example.com/og/home", alt: "My post", width: 1200, height: 630 }]);

  const seo = metadataFor({ title: "Exact SEO title", exactTitle: true, path: "/blog/x", canonical: "https://other.com/x" });
  assert.deepEqual(seo.title, { absolute: "Exact SEO title" });
  assert.equal(seo.alternates?.canonical, "https://other.com/x");
  assert.equal((seo.openGraph as Record<string, unknown>).type, "website");

  // Uploaded images carry no size: crawlers measure them.
  const uploaded = metadataFor({ title: "X", path: "/x", image: "https://cdn.example.com/a.webp" });
  assert.deepEqual((uploaded.openGraph as Record<string, unknown>).images, [{ url: "https://cdn.example.com/a.webp", alt: "X" }]);
});

test("only social profile links become sameAs", () => {
  assert.deepEqual(
    socialProfiles([
      { href: "/#contact" },
      { href: "https://www.linkedin.com/in/someone" },
      { href: "https://github.com/someone" },
      { href: "https://github.com/someone" },
      { href: "https://evil-linkedin.com.example/x" },
      { href: "mailto:a@b.co" },
      {},
    ]),
    ["https://www.linkedin.com/in/someone", "https://github.com/someone"],
  );
});

test("breadcrumbs are absolute and ordered", () => {
  const crumbs = breadcrumbSchema([{ name: "Home", path: "/" }, { name: "Insights", path: "/blog" }]);
  assert.deepEqual(crumbs.itemListElement.map((i) => [i.position, i.item]), [
    [1, "https://example.com/"],
    [2, "https://example.com/blog"],
  ]);
});

test("staging and preview deployments are not indexable", () => {
  const saved = { noindex: process.env.SITE_NOINDEX, vercel: process.env.VERCEL_ENV };
  try {
    delete process.env.SITE_NOINDEX;
    delete process.env.VERCEL_ENV;
    assert.equal(isIndexable(), true);
    process.env.VERCEL_ENV = "preview";
    assert.equal(isIndexable(), false);
    process.env.VERCEL_ENV = "production";
    process.env.SITE_NOINDEX = "true";
    assert.equal(isIndexable(), false);
  } finally {
    if (saved.noindex === undefined) delete process.env.SITE_NOINDEX;
    else process.env.SITE_NOINDEX = saved.noindex;
    if (saved.vercel === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = saved.vercel;
  }
});

test("the RSS feed escapes content and dates items", () => {
  assert.equal(escapeXml(`<a href="x">&'\u0001</a>`), "&lt;a href=&quot;x&quot;&gt;&amp;&apos;&lt;/a&gt;");
  const xml = renderRss({
    title: "Feed & more",
    description: "D",
    siteUrl: "https://example.com/blog",
    feedUrl: "https://example.com/feed.xml",
    items: [
      { title: "A <b>", url: "https://example.com/blog/a", publishedAt: "2026-01-02T00:00:00.000Z", categories: ["CRM"] },
      { title: "No date", url: "https://example.com/blog/b" },
    ],
  });
  assert.match(xml, /<title>Feed &amp; more<\/title>/);
  assert.match(xml, /<title>A &lt;b&gt;<\/title>/);
  assert.match(xml, /<pubDate>Fri, 02 Jan 2026 00:00:00 GMT<\/pubDate>/);
  assert.match(xml, /<lastBuildDate>Fri, 02 Jan 2026 00:00:00 GMT<\/lastBuildDate>/);
  assert.match(xml, /<category>CRM<\/category>/);
  assert.match(xml, /rel="self"/);
});

test("the site URL falls back to Vercel's production domain, not localhost", async () => {
  const { getSiteUrl } = await import("../src/lib/seo.ts");
  const saved = { site: process.env.SITE_URL, vercel: process.env.VERCEL_PROJECT_PRODUCTION_URL };
  try {
    delete process.env.SITE_URL;
    process.env.VERCEL_PROJECT_PRODUCTION_URL = "hohoangnhan.cv";
    assert.equal(getSiteUrl(), "https://hohoangnhan.cv");
    process.env.SITE_URL = "https://example.com/";
    assert.equal(getSiteUrl(), "https://example.com");
  } finally {
    process.env.SITE_URL = saved.site;
    if (saved.vercel === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL;
    else process.env.VERCEL_PROJECT_PRODUCTION_URL = saved.vercel;
  }
});
