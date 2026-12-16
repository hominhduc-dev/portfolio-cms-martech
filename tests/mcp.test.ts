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
        if (row.id !== where.id || row.status !== where.status || +row.updatedAt !== +where.updatedAt) return { count: 0 };
        row = { ...row, ...data, updatedAt: new Date(+row.updatedAt + 10) };
        return { count: 1 };
      },
      findUniqueOrThrow: async () => row,
    },
  };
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
    post: { findMany: async () => [row], findUnique: async () => row },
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
  assert.equal((await writer.listTools()).tools.length, 12);
  assert.equal((await admin.listTools()).tools.length, 17);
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
  assert.ok(!(await call(writer, "list_media", { query: "sample" })).isError);
  assert.ok(!(await call(writer, "get_media", { id: 2 })).isError);
  assert.ok(!(await call(writer, "get_media_usage", { id: 2 })).isError);
  assert.ok(!(await call(admin, "update_media", { id: 2, alt: "New" })).isError);
  assert.equal(image.alt, "New");
  const restricted = ["update_media", "publish_project", "unpublish_project", "reorder_projects"];
  assert.ok(!(await writer.listTools()).tools.some(tool => restricted.includes(tool.name)));
});
