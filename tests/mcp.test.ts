import sharp from "sharp";
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createHash, randomBytes } from "node:crypto";
import express from "express";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

test("remote MCP: authentication, isolated draft and publish tools, revision checks", async t => {
  process.env.DATABASE_URL = "postgresql://localhost:1/unused";
  process.env.JWT_SECRET = "test-only";
  const { mcpRouter } = await import("../server/src/mcp.ts");
  const { prisma } = await import("../server/src/db.ts");
  const draft = randomBytes(32).toString("hex");
  const publisher = randomBytes(32).toString("hex");
  const hash = (key: string) => createHash("sha256").update(key).digest("hex");
  let row: any;
  const revisions: any[] = [];
  const tx = {
    postSlugRedirect: { findUnique: async () => null },
    postRevision: {
      findFirst: async () => revisions.at(-1), findMany: async () => [],
      create: async ({ data }: any) => revisions.push(data),
    },
    post: {
      create: async ({ data }: any) => (row = { ...data, id: 7, updatedAt: new Date() }),
      updateMany: async ({ data, where }: any) => {
        if (row.id !== where.id || (where.status !== undefined && row.status !== where.status) ||
          +row.updatedAt !== +where.updatedAt) return { count: 0 };
        row = { ...row, ...data, updatedAt: new Date(+row.updatedAt + 10) };
        return { count: 1 };
      },
      findUniqueOrThrow: async () => row,
    },
  };
  const downloads: string[] = [];
  let project: any;
  let image: any;
  let uploads = 0;
  const storage = {
    upload: async (_bytes: Buffer, filename: string, type: string) => {
      assert.equal(type, "image/webp");
      uploads++;
      return { path: filename, url: "https://example.org/" + filename };
    },
    remove: async () => {},
    download: async (url: string) => {
      downloads.push(url);
      return sharp({ create: { width: 40, height: 20, channels: 3, background: "blue" } }).png().toBuffer();
    },
  };
  const projects = {
    findMany: async () => [project],
    findUnique: async () => project,
    findUniqueOrThrow: async () => project,
    create: async ({ data }: any) => (project = { id: 1, updatedAt: new Date(), ...data }),
    updateMany: async ({ where, data }: any) => {
      if (where.id !== project.id || +where.updatedAt !== +project.updatedAt ||
        (where.published !== undefined && project.published !== where.published)) return { count: 0 };
      project = { ...project, ...data, updatedAt: new Date(+project.updatedAt + 100) };
      return { count: 1 };
    },
  };
  const db = {
    project: projects,
    media: {
      create: async ({ data }: any) => (image = { id: 2, ...data }),
      findMany: async () => [image],
      findUnique: async () => image,
      updateMany: async ({ data }: any) => { Object.assign(image, data); return { count: 1 }; },
    },
    $queryRaw: async () => [],
    siteAsset: { findMany: async () => [] },
    $transaction: async (fn: any) => fn({ ...tx, project: projects }),
    post: { findMany: async () => [row], findUnique: async ({ where }: { where: { id: number } }) => (row && where.id === row.id ? row : null) },
  } as unknown as typeof prisma;
  const app = express();
  app.use("/off", mcpRouter({}));
  app.use("/mcp", mcpRouter({ MCP_DRAFT_SHA256: hash(draft), MCP_PUBLISH_SHA256: hash(publisher) }, db, storage));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const url = new URL("http://127.0.0.1:" + address.port + "/mcp");
  assert.equal((await fetch(new URL("/off", url))).status, 404);
  assert.equal((await fetch(url)).status, 405);
  assert.equal((await fetch(url, { method: "POST" })).status, 401);
  assert.equal((await fetch(url, { method: "POST", headers: { Origin: "https://example.org", Authorization: "Bearer " + publisher } })).status, 403);
  async function connect(token: string) {
    const client = new Client({ name: "integration", version: "1" });
    await client.connect(new StreamableHTTPClientTransport(url, {
      requestInit: { headers: { Authorization: "Bearer " + token } },
    }));
    t.after(() => client.close());
    return client;
  }
  const writer = await connect(draft);
  const admin = await connect(publisher);
  assert.equal((await writer.listTools()).tools.length, 16);
  assert.equal((await admin.listTools()).tools.length, 21);
  const call = (client: Client, name: string, args: object) => client.callTool({ name, arguments: { ...args } });
  assert.ok((await call(writer, "create_draft", { title: "Unsupported", markdown: "#### Too deep" })).isError);
  assert.equal(revisions.length, 0);
  const created = await call(writer, "create_draft", {
    title: "Bài viết", markdown: "## Hello\n\n**World**\n\n<script>test</script>", tags: ["one", "One"], status: "PUBLISHED",
  });
  assert.ok(!created.isError, JSON.stringify(created));
  assert.equal(row.status, "DRAFT");
  assert.equal(row.slug, "bai-viet");
  assert.equal(JSON.parse(row.body).content[0].type, "heading");
  assert.deepEqual(row.tags, ["one"]);
  assert.ok(!(await call(writer, "list_posts", {})).isError);
  assert.ok(!(await call(writer, "get_post", { id: 7 })).isError);
  const version = () => ({ id: 7, updatedAt: row.updatedAt.toISOString() });
  const old = version();
  const denied = await call(writer, "publish_post", old).catch(() => ({ isError: true }));
  assert.ok(denied.isError);
  assert.ok(!(await call(writer, "update_draft", { ...old, title: "Revised" })).isError);
  assert.ok((await call(admin, "publish_post", old)).isError);
  assert.ok((await call(admin, "publish_post", { ...version(), publishedAt: "2020-01-01T00:00:00Z" })).isError);
  const future = new Date(Date.now() + 86400000).toISOString();
  assert.ok(!(await call(admin, "publish_post", { ...version(), publishedAt: future })).isError);
  assert.equal(row.publishedAt.toISOString(), future);
  assert.equal(row.status, "PUBLISHED");
  assert.ok((await call(writer, "update_draft", { ...version(), title: "Overwrite" })).isError);
  assert.equal(revisions.length, 3);
  assert.ok(!(await call(admin, "create_draft", { title: "Immediate", markdown: "Hello" })).isError);
  assert.ok(!(await call(admin, "publish_post", version())).isError);
  assert.equal(row.status, "PUBLISHED");
  assert.ok(row.publishedAt <= new Date());

  // update_post_hero_image on a published post.
  const message = (res: { content?: unknown }) => (res.content as { text?: string }[] | undefined)?.[0]?.text ?? "";
  const hero = "https://cdn.example.org/media/cover.webp";
  const before = { ...row };
  const unauthorized = await fetch(url, {
    method: "POST",
    headers: { Authorization: "Bearer " + randomBytes(32).toString("hex"), "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "update_post_hero_image", arguments: { ...version(), heroImageUrl: hero } } }),
  });
  assert.equal(unauthorized.status, 401);
  const blocked = await call(writer, "update_post_hero_image", { ...version(), heroImageUrl: hero });
  assert.ok(blocked.isError);
  assert.match(message(blocked), /requires publish access/);
  for (const bad of [
    "http://cdn.example.org/a.png", "javascript:alert(1)", "not a url", "https://127.0.0.1/a.png",
    "https://localhost/a.png", "https://10.0.0.5/a.png", "https://[::1]/a.png", "https://user:pw@example.org/a.png",
    "https://169.254.169.254/latest/meta-data", "https://intranet/a.png",
  ]) {
    const res = await call(admin, "update_post_hero_image", { ...version(), heroImageUrl: bad });
    assert.ok(res.isError, bad);
  }
  const missing = await call(admin, "update_post_hero_image", { ...version(), id: 999, heroImageUrl: hero });
  assert.ok(missing.isError);
  assert.match(message(missing), /Post not found/);
  const stale = await call(admin, "update_post_hero_image", { id: 7, updatedAt: new Date(+row.updatedAt - 1000).toISOString(), heroImageUrl: hero });
  assert.ok(stale.isError);
  assert.match(message(stale), /Version conflict/);
  assert.deepEqual(row, before);
  const revisionCount = revisions.length;
  const updated = await call(admin, "update_post_hero_image", { ...version(), heroImageUrl: hero });
  assert.ok(!updated.isError, message(updated));
  const out = JSON.parse(message(updated));
  assert.deepEqual(Object.keys(out).sort(), ["heroImageUrl", "id", "status", "title", "updatedAt"]);
  assert.equal(out.heroImageUrl, hero);
  assert.equal(out.status, "PUBLISHED");
  assert.equal(out.updatedAt, row.updatedAt.toISOString());
  assert.ok(+row.updatedAt > +before.updatedAt);
  const { heroImageUrl: _after, updatedAt: _t1, ...keptAfter } = row;
  const { heroImageUrl: _before, updatedAt: _t2, ...keptBefore } = before;
  assert.deepEqual(keptAfter, keptBefore);
  assert.equal(revisions.length, revisionCount + 1);
  const extra = await call(admin, "update_post_hero_image", { ...version(), heroImageUrl: hero, title: "ignored", status: "DRAFT" });
  assert.ok(!extra.isError, message(extra));
  assert.equal(row.title, before.title);
  assert.equal(row.status, "PUBLISHED");
  assert.ok(!(await call(writer, "create_draft", { title: "Draft hero", markdown: "Body" })).isError);
  const own = await call(writer, "update_post_hero_image", { ...version(), heroImageUrl: hero });
  assert.ok(!own.isError, message(own));
  assert.equal(JSON.parse(message(own)).status, "DRAFT");

  // SEO, content and link tools on a published post.
  assert.ok(!(await call(admin, "create_draft", {
    title: "Live article", seoTitle: "Old SEO", seoDescription: "Old description", excerpt: "Old excerpt",
    markdown: "## Intro\n\nSee [docs](https://old.example.org/a) and [again](https://old.example.org/a).\n\n[keep](https://keep.example.org/)\n",
  })).isError);
  assert.ok(!(await call(admin, "publish_post", version())).isError);
  assert.equal(row.status, "PUBLISHED");
  const live = () => ({ ...row });
  const sameExcept = (before: Record<string, unknown>, ...changed: string[]) => {
    const strip = (r: Record<string, unknown>) =>
      Object.fromEntries(Object.entries(r).filter(([k]) => k !== "updatedAt" && !changed.includes(k)));
    assert.deepEqual(strip(row), strip(before));
  };

  // update_post_seo
  let snapshot = live();
  const draftTools = (await writer.listTools()).tools.map(tool => tool.name);
  for (const name of ["update_post_seo", "update_post_content", "replace_post_link"]) assert.ok(draftTools.includes(name), name);
  const seoDenied = await call(writer, "update_post_seo", { ...version(), seoTitle: "X" });
  assert.match(message(seoDenied), /requires publish access/);
  assert.match(message(await call(admin, "update_post_seo", version())), /Supply seoTitle/);
  assert.ok((await call(admin, "update_post_seo", { ...version(), seoDescription: "x".repeat(321) })).isError);
  assert.match(message(await call(admin, "update_post_seo", { ...version(), id: 999, seoTitle: "X" })), /Post not found/);
  assert.match(message(await call(admin, "update_post_seo", {
    id: row.id, updatedAt: new Date(+row.updatedAt - 1000).toISOString(), seoTitle: "X",
  })), /Version conflict/);
  sameExcept(snapshot);
  const seo = await call(admin, "update_post_seo", { ...version(), seoTitle: "  New SEO title ", seoDescription: "", excerpt: "New excerpt" });
  assert.ok(!seo.isError, message(seo));
  assert.deepEqual(Object.keys(JSON.parse(message(seo))).sort(),
    ["excerpt", "id", "seoDescription", "seoTitle", "status", "title", "updatedAt"]);
  assert.equal(row.seoTitle, "New SEO title");
  assert.equal(row.seoDescription, null);
  assert.equal(row.excerpt, "New excerpt");
  sameExcept(snapshot, "seoTitle", "seoDescription", "excerpt");

  // replace_post_link
  snapshot = live();
  assert.match(message(await call(writer, "replace_post_link", {
    ...version(), oldUrl: "https://old.example.org/a", newUrl: "https://new.example.org/b",
  })), /requires publish access/);
  for (const bad of ["javascript:alert(1)", "//evil.example", "https://u:p@new.example.org/", "data:text/html,x", "ftp://x.org/a"]) {
    assert.ok((await call(admin, "replace_post_link", { ...version(), oldUrl: "https://old.example.org/a", newUrl: bad })).isError, bad);
  }
  const notFound = await call(admin, "replace_post_link", { ...version(), oldUrl: "https://nope.example.org/", newUrl: "/blog/x" });
  assert.match(message(notFound), /No link with exactly that URL[\s\S]*https:\/\/keep\.example\.org\//);
  sameExcept(snapshot);
  const relinked = await call(admin, "replace_post_link", {
    ...version(), oldUrl: "https://old.example.org/a", newUrl: "https://new.example.org/b",
  });
  assert.ok(!relinked.isError, message(relinked));
  assert.equal(JSON.parse(message(relinked)).replaced, 2);
  assert.equal(row.body.split("https://new.example.org/b").length - 1, 2);
  assert.ok(!row.body.includes("https://old.example.org/a"));
  assert.ok(row.body.includes("https://keep.example.org/"));
  assert.ok(row.body.includes("again"));
  sameExcept(snapshot, "body");

  // update_post_content
  snapshot = live();
  assert.match(message(await call(writer, "update_post_content", { ...version(), markdown: "## X" })), /requires publish access/);
  assert.ok((await call(admin, "update_post_content", { ...version(), markdown: "| a | b |\n| - | - |\n| 1 | 2 |" })).isError);
  sameExcept(snapshot);
  const rewritten = await call(admin, "update_post_content", { ...version(), markdown: "## Fresh\n\nNew body." });
  assert.ok(!rewritten.isError, message(rewritten));
  assert.equal(JSON.parse(row.body).content[0].type, "heading");
  assert.ok(row.body.includes("New body."));
  sameExcept(snapshot, "body");
  const embed = { type: "doc", content: [{ type: "youtube", attrs: { src: "https://youtu.be/x" } },
    { type: "paragraph", content: [{ type: "text", text: "u", marks: [{ type: "underline" }] }] }] };
  row.body = JSON.stringify(embed);
  snapshot = live();
  const lossy = await call(admin, "update_post_content", { ...version(), markdown: "## Replace" });
  assert.match(message(lossy), /youtube, underline formatting/);
  sameExcept(snapshot);

  const input = { title: "Portfolio", summary: "CMS", role: "Developer", year: "2026", published: true };
  const key = () => ({ id: 1, updatedAt: project.updatedAt.toISOString() });
  assert.ok((await call(writer, "create_project", { ...input, link: "javascript:alert(1)" })).isError);
  assert.ok(!(await call(writer, "create_project", input)).isError);
  assert.equal(project.published, false);
  const initial = key();
  assert.ok(!(await call(writer, "list_projects", {})).isError);
  assert.ok(!(await call(writer, "get_project", { id: 1 })).isError);
  assert.ok(!(await call(writer, "update_project", { ...key(), title: "New", published: true })).isError);
  assert.equal(project.published, false);
  assert.equal(project.title, "New");
  assert.ok((await call(admin, "publish_project", initial)).isError);
  assert.ok(!(await call(admin, "publish_project", key())).isError);
  assert.equal(project.published, true);
  assert.ok((await call(writer, "update_project", { ...key(), title: "Blocked" })).isError);
  assert.equal(project.title, "New");
  assert.ok(!(await call(admin, "reorder_projects", { projects: [{ ...key(), order: 5 }] })).isError);
  assert.equal(project.order, 5);
  assert.ok(!(await call(admin, "unpublish_project", key())).isError);
  assert.equal(project.published, false);

  const png = await sharp({ create: { width: 32, height: 24, channels: 3, background: "red" } }).png().toBuffer();
  const payload = { filename: "sample.png", base64: png.toString("base64"), alt: "Red" };
  assert.ok((await call(writer, "upload_image", { ...payload, base64: "ZmFrZQ==" })).isError);
  assert.equal(uploads, 0);
  assert.ok(!(await call(writer, "upload_image", payload)).isError);
  assert.equal(uploads, 1);
  assert.equal(image.url, "https://example.org/sample.webp");
  assert.equal(image.width, 32);
  assert.equal(image.height, 24);
  const tools = (await writer.listTools()).tools;
  assert.deepEqual(tools.find(tool => tool.name === "upload_image")?._meta, { "openai/fileParams": ["file"] });
  const attachment = { download_url: "https://files.example.org/abc?sig=1", file_id: "file_abc", file_name: "Hero Shot.PNG" };
  assert.ok((await call(writer, "upload_image", {})).isError);
  assert.ok((await call(writer, "upload_image", { ...payload, file: attachment })).isError);
  assert.equal(downloads.length, 0);
  const fromFile = await call(writer, "upload_image", { file: attachment, alt: "Blue" });
  assert.ok(!fromFile.isError, JSON.stringify(fromFile));
  assert.deepEqual(downloads, [attachment.download_url]);
  assert.equal(uploads, 2);
  assert.equal(image.url, "https://example.org/Hero-Shot.webp");
  assert.equal(image.width, 40);
  assert.ok(!(await call(writer, "list_media", { query: "sample" })).isError);
  assert.ok(!(await call(writer, "get_media", { id: 2 })).isError);
  assert.ok(!(await call(writer, "get_media_usage", { id: 2 })).isError);
  assert.ok(!(await call(admin, "update_media", { id: 2, alt: "New" })).isError);
  assert.equal(image.alt, "New");
  const restricted = ["update_media", "publish_project", "unpublish_project", "reorder_projects"];
  assert.ok(!(await writer.listTools()).tools.some(tool => restricted.includes(tool.name)));
});
