import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";

process.env.DOTENV_CONFIG_PATH = "tests/.env.does-not-exist";
process.env.DATABASE_URL = "postgresql://test:test@127.0.0.1:1/test";
process.env.JWT_SECRET = "test-secret";
process.env.SUPABASE_URL = "";
process.env.SUPABASE_KEY = "";
process.env.SUPABASE_BUCKET = "";

const { optimizeImage, MAX_IMAGE_DIMENSION } = await import("../server/src/image-process.ts");
const { normalizeTags, slugify, snapshotOf } = await import("../server/src/routes/posts.ts");
const utils = await import("../src/components/admin/post-utils.ts");

test("uploads are resized, converted to WebP and stripped of EXIF; GIFs are untouched", async () => {
  const big = await sharp({ create: { width: 3000, height: 1200, channels: 3, background: "#3366ff" } })
    .jpeg()
    .withExif({ IFD0: { Copyright: "secret-owner", Artist: "camera" } })
    .toBuffer();
  assert.ok((await sharp(big).metadata()).exif, "fixture should carry EXIF");

  const out = await optimizeImage(big, "image/jpeg");
  assert.equal(out.mimetype, "image/webp");
  assert.equal(out.extension, "webp");
  assert.equal(out.width, MAX_IMAGE_DIMENSION);
  assert.equal(out.height, 960);
  const meta = await sharp(out.buffer).metadata();
  assert.equal(meta.format, "webp");
  assert.equal(meta.exif, undefined);

  const small = await sharp({ create: { width: 40, height: 30, channels: 4, background: "#0000" } }).png().toBuffer();
  const smallOut = await optimizeImage(small, "image/png");
  assert.equal(smallOut.width, 40, "small images are not enlarged");

  const gif = await sharp({ create: { width: 10, height: 6, channels: 3, background: "#0f0" } }).gif().toBuffer();
  const gifOut = await optimizeImage(gif, "image/gif");
  assert.equal(gifOut.mimetype, "image/gif");
  assert.equal(gifOut.buffer, gif);
  assert.equal(gifOut.width, 10);
});

test("tags are trimmed and de-duplicated without caring about case", () => {
  assert.deepEqual(normalizeTags([" SEO ", "seo", "", "Growth", "growth ", "Ops"]), ["SEO", "Growth", "Ops"]);
});

test("slugs handle Vietnamese text", () => {
  assert.equal(slugify("Đường đến thành công: Tối ưu SEO!"), "duong-den-thanh-cong-toi-uu-seo");
  assert.equal(utils.slugifyTitle("Đường đến thành công"), "duong-den-thanh-cong");
  assert.equal(slugify("!!!"), "post");
});

test("revision snapshots hold every editable field", () => {
  const now = new Date("2026-12-15T10:00:00Z");
  const snap = snapshotOf({
    id: 1,
    title: "T",
    slug: "t",
    excerpt: null,
    body: "{}",
    tags: ["a"],
    heroImageUrl: null,
    heroImagePath: null,
    featured: false,
    status: "PUBLISHED",
    publishedAt: now,
    seoTitle: "S",
    seoDescription: null,
    ogImageUrl: null,
    canonicalUrl: null,
    createdAt: now,
    updatedAt: now,
  });
  assert.equal(snap.publishedAt, now.toISOString());
  assert.equal(snap.seoTitle, "S");
  assert.ok(!("id" in snap) && !("updatedAt" in snap));
});

test("editor form round-trips a post and builds the save payload", () => {
  const body = JSON.stringify({
    type: "doc",
    content: [
      { type: "heading", content: [{ type: "text", text: "My title" }] },
      { type: "paragraph", content: [{ type: "text", text: "Hello" }] },
    ],
  });
  const form = utils.postToForm({
    title: "My title",
    slug: "my-title",
    excerpt: null,
    body,
    tags: ["x"],
    status: "PUBLISHED",
    publishedAt: "2027-01-01T08:00:00.000Z",
    seoTitle: null,
    ogImageUrl: "https://cdn.example/og.webp",
  });
  // The title repeated as the first block of old posts is dropped.
  assert.equal(form.body?.content?.length, 1);
  assert.equal(form.seoTitle, "");

  const payload = utils.formToPayload({ ...form, seoTitle: "  Custom  ", canonicalUrl: "" }, "PUBLISHED");
  assert.equal(payload.seoTitle, "Custom");
  assert.equal(payload.canonicalUrl, null);
  assert.equal(payload.ogImageUrl, "https://cdn.example/og.webp");
  assert.equal(payload.publishedAt, "2027-01-01T08:00:00.000Z");
  assert.equal(utils.formToPayload(form, "DRAFT").publishedAt, undefined);

  assert.equal(utils.isScheduled({ status: "PUBLISHED", publishedAt: "2027-01-01T08:00:00Z" }, Date.parse("2026-12-15")), true);
  assert.equal(utils.isScheduled({ status: "DRAFT", publishedAt: "2027-01-01T08:00:00Z" }, Date.parse("2026-12-15")), false);

  const local = utils.toLocalInputValue("2027-01-01T08:00:00.000Z");
  assert.equal(utils.fromLocalInputValue(local), "2027-01-01T08:00:00.000Z");
});

test("reading time counts the words of Tiptap, HTML and Markdown bodies", async () => {
  const { estimatePostReadingMinutes } = await import("../src/lib/reading-time.ts");
  const words = (n: number) => Array.from({ length: n }, (_, i) => "word" + i).join(" ");
  const doc = (text: string) =>
    JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });
  assert.equal(estimatePostReadingMinutes(""), 0);
  assert.equal(estimatePostReadingMinutes(null), 0);
  assert.equal(estimatePostReadingMinutes(doc(words(10))), 1);
  assert.equal(estimatePostReadingMinutes(doc(words(401))), 3);
  // Markup and JSON keys are not counted as words.
  assert.equal(estimatePostReadingMinutes("<p>" + words(200) + "</p><img src=x>"), 1);
  assert.equal(estimatePostReadingMinutes("# Title\n\n" + words(250)), 2);
});
