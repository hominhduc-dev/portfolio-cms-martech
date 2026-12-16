import test from "node:test";
import assert from "node:assert/strict";
import { collectTags, tagPath, tagSlug } from "../src/lib/tags.ts";
import { ogImagePath } from "../src/lib/seo.ts";
import { titleStyle } from "../src/lib/og.tsx";

test("tag slugs are URL-safe, including Vietnamese tags", () => {
  assert.equal(tagSlug("Email Marketing"), "email-marketing");
  assert.equal(tagSlug("Tự động hóa"), "tu-dong-hoa");
  assert.equal(tagSlug("Đo lường & ROI"), "do-luong-roi");
  assert.equal(tagSlug("n8n"), "n8n");
  assert.equal(tagPath("CRM"), "/blog/tag/crm");
});

test("tags group spellings, count posts and keep the newest update", () => {
  const tags = collectTags([
    { tags: ["CRM", "n8n"], updatedAt: "2026-01-01T00:00:00.000Z" },
    { tags: ["crm", "CRM"], updatedAt: "2026-03-01T00:00:00.000Z" },
    { tags: ["CRM"], updatedAt: "2026-02-01T00:00:00.000Z" },
    { tags: ["  "] },
  ]);
  assert.deepEqual(
    tags.map(({ slug, name, count, lastModified }) => ({ slug, name, count, lastModified })),
    [
      { slug: "crm", name: "CRM", count: 3, lastModified: "2026-03-01T00:00:00.000Z" },
      { slug: "n8n", name: "n8n", count: 1, lastModified: "2026-01-01T00:00:00.000Z" },
    ],
  );
  assert.deepEqual(tags[0].variants, ["CRM", "crm"]);
});

test("generated share images are versioned per post", () => {
  assert.equal(ogImagePath.page("blog"), "/og/blog");
  assert.equal(ogImagePath.tag("email-marketing"), "/og/tag/email-marketing");
  assert.equal(ogImagePath.post("a b"), "/og/post/a%20b");
  assert.equal(ogImagePath.post("x", "2026-01-02T00:00:00.000Z"), "/og/post/x?v=1767312000000");
});

test("long titles get smaller type and are cut at a word", () => {
  assert.equal(titleStyle("Short title").fontSize, 80);
  const long = titleStyle("Hướng dẫn triển khai REST API với Node.js ".repeat(5));
  assert.ok(long.text.length <= 118, String(long.text.length));
  assert.ok(long.text.endsWith("…"));
  assert.equal(long.fontSize, 50);
});
