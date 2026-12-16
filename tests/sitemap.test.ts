import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
// The serializer Next itself uses for app/sitemap.ts.
const { resolveSitemap } = require("next/dist/build/webpack/loaders/metadata/resolve-route-data.js") as {
  resolveSitemap: (data: unknown) => string;
};

test("the sitemap stays valid XML when an image URL has a query string", async () => {
  process.env.API_URL = "http://content.test/api";
  process.env.SITE_URL = "https://example.com";
  const post = {
    id: 1, title: "A & B", slug: "a-b", tags: ["CRM"], status: "PUBLISHED", featured: false,
    createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-02T00:00:00.000Z",
    publishedAt: "2026-01-01T00:00:00.000Z", heroImageUrl: "https://img.test/p.jpg?w=1200&q=80",
  };
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL) => {
    const url = String(input);
    const body = url.includes("/projects") ? { data: [] } : { data: [post], meta: { total: 1 } };
    return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  try {
    const { default: sitemap } = await import("../src/app/sitemap.ts");
    const xml = resolveSitemap(await sitemap());
    assert.doesNotMatch(xml, /&(?!(amp|lt|gt|quot|apos);)/, "bare & in sitemap XML");
    assert.match(xml, /<image:loc>https:\/\/img\.test\/p\.jpg\?w=1200&amp;q=80<\/image:loc>/);
    assert.match(xml, /<loc>https:\/\/example\.com\/blog\/a-b<\/loc>/);
  } finally {
    globalThis.fetch = realFetch;
  }
});
