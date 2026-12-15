import test from "node:test";
import assert from "node:assert/strict";
import { samplePosts } from "../prisma/sample-posts.ts";
import { sampleHtmlToDoc } from "../prisma/seed-posts.ts";
import { renderPost } from "../src/lib/render-post.ts";

const slugs = new Set(samplePosts.map((post) => post.slug));

test("sample posts have unique, URL-safe slugs", () => {
  assert.equal(slugs.size, samplePosts.length);
  for (const { slug } of samplePosts) assert.match(slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
});

for (const post of samplePosts) {
  test(`${post.slug}: meets the on-page SEO rules`, () => {
    assert.ok(post.title.length <= 60, `title is ${post.title.length} chars`);
    assert.ok(
      post.excerpt.length >= 120 && post.excerpt.length <= 160,
      `excerpt is ${post.excerpt.length} chars`,
    );
    assert.ok(post.tags.length > 0);

    const doc = sampleHtmlToDoc(post.html);
    const { html, toc, readingMinutes } = renderPost(JSON.stringify(doc), undefined, post.title, post.excerpt);

    assert.doesNotMatch(html, /<h1/, "the page already renders the title as H1");
    assert.ok(toc.filter((item) => item.level === 2).length >= 3, "needs at least three H2 sections");
    assert.ok(readingMinutes >= 3, `only ${readingMinutes} min of reading`);

    const internal = [...html.matchAll(/href="\/blog\/([^"#?]+)"/g)].map((match) => match[1]);
    assert.ok(internal.length >= 2, "needs at least two internal links");
    for (const target of internal) {
      assert.ok(slugs.has(target), `links to unknown article /blog/${target}`);
      assert.notEqual(target, post.slug, "links to itself");
    }
    // Code blocks keep their declared language instead of a guessed one.
    const declared = [...post.html.matchAll(/class="language-([\w-]+)"/g)].map((m) => m[1]);
    const rendered = [...html.matchAll(/<pre data-language="([\w-]+)"/g)].map((m) => m[1]);
    assert.deepEqual(rendered, declared);

    // Internal links open in place; only external links open a new tab.
    assert.doesNotMatch(html, /<a [^>]*href="\/[^"]*"[^>]*target=/);
  });
}
