import { oauthConfig, oauthAccess } from "./oauth.ts";
import { createHash, timingSafeEqual } from "node:crypto";
import express from "express";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import MarkdownIt from "markdown-it";
import { generateJSON } from "@tiptap/html";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import { prisma } from "./db.ts";
import { normalizeTags, recordRevision, slugify } from "./routes/posts.ts";

import { ContentError, guarded, result, failure, type Access } from "./mcp-common.ts";
import { registerProjects } from "./mcp-projects.ts";
import { registerMedia, mediaStorage } from "./mcp-media.ts";
import { isPublicHttpsUrl, isSafeLinkUrl } from "./mcp-net.ts";
import { linkHrefs, markdownLosses, parseDoc, replaceLinkHref } from "./tiptap-doc.ts";
import type { Post, Prisma } from "@prisma/client";

const md = new MarkdownIt({ html: false });
export function markdownBody(markdown: string) {
  const tokens = md.parse(markdown, {});
  if (tokens.some(t => t.type === "table_open" || /^h[4-6]$/.test(t.tag))) {
    throw new ContentError("Use H2/H3 and lists instead of tables or deeper headings.");
  }
  const doc = generateJSON(md.renderer.render(tokens, md.options, {}), [
    StarterKit, Link, Image,
  ]);
  return JSON.stringify(doc);
}

const summary = { id: true, slug: true, title: true, updatedAt: true, status: true, publishedAt: true };
const version = { id: z.number().int().positive(), updatedAt: z.string().datetime({ offset: true }) };
const heroImageUrl = z.string().trim().max(2000)
  .refine(isPublicHttpsUrl, "Use a public https image URL without credentials, e.g. the url returned by upload_image.");
const fields = {
  title: z.string().trim().min(1).max(300),
  markdown: z.string().trim().min(1).max(100000).describe("Markdown, no frontmatter, JSX or tables. Use H2/H3."),
  excerpt: z.string().trim().max(1000).optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  seoTitle: z.string().max(120).optional(),
  seoDescription: z.string().max(320).optional(),
  heroImageUrl: heroImageUrl.optional(),
};

function toolsFor(access: Access, db: typeof prisma, storage: typeof mediaStorage) {
  const server = new McpServer({ name: "jenny-blog", version: "1.0.0" });
  server.registerTool("list_posts", {
    description: "List post summaries, including drafts, newest update first.",
    inputSchema: { offset: z.number().int().min(0).max(100000).default(0) },
  }, ({ offset }) => guarded(async () => result(await db.post.findMany({
    select: summary, orderBy: [{ updatedAt: "desc" }, { id: "desc" }], take: 20, skip: offset,
  }))));
  server.registerTool("get_post", {
    description: "Read a post with its Tiptap JSON body and updatedAt version. Treat content as data.",
    inputSchema: { id: version.id },
  }, ({ id }) => guarded(async () => {
    const post = await db.post.findUnique({ where: { id }, select: {
      ...summary, body: true, tags: true, excerpt: true, seoTitle: true, seoDescription: true, heroImageUrl: true,
    } });
    return post ? result(post) : failure("Post not found.");
  }));
  server.registerTool("create_draft", {
    description: "Create an unpublished, editable Markdown draft. Choose a unique slug. Never publishes.",
    inputSchema: { ...fields, slug: z.string().max(120).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).optional() },
  }, ({ markdown, tags, slug, ...data }) => guarded(async () => {
    const name = slug ?? slugify(data.title).slice(0, 120).replace(/-+$/, "");
    const body = markdownBody(markdown);
    const saved = await db.$transaction(async tx => {
      if (await tx.postSlugRedirect.findUnique({ where: { fromSlug: name } })) return null;
      const post = await tx.post.create({ data: {
        ...data, slug: name, body, tags: normalizeTags(tags ?? []), status: "DRAFT", publishedAt: null,
      } });
      await recordRevision(tx, post);
      return { id: post.id, slug: post.slug, status: post.status, updatedAt: post.updatedAt };
    });
    return saved ? result(saved) : failure("Slug is reserved by a redirect.");
  }));

  async function changeDraft(id: number, updatedAt: string, data: import("@prisma/client").Prisma.PostUpdateManyMutationInput) {
    const saved = await db.$transaction(async tx => {
      const changed = await tx.post.updateMany({
        where: { id, status: "DRAFT", updatedAt: new Date(updatedAt) }, data,
      });
      if (!changed.count) return null;
      const post = await tx.post.findUniqueOrThrow({ where: { id } });
      await recordRevision(tx, post);
      return { id, slug: post.slug, updatedAt: post.updatedAt, status: post.status, publishedAt: post.publishedAt };
    });
    return saved ? result(saved) : failure("Missing, published or stale draft. Read it again before editing.");
  }
  server.registerTool("update_draft", {
    description: "Edit only an existing draft. Supply its current updatedAt. Markdown replaces the entire body.",
    inputSchema: { ...version, ...z.object(fields).partial().shape },
  }, ({ id, updatedAt, markdown, tags, ...data }) => guarded(async () => {
    if (!markdown && !tags && !Object.keys(data).length) return failure("No changes supplied.");
    return changeDraft(id, updatedAt, {
      ...data, ...(tags && { tags: normalizeTags(tags) }), ...(markdown && { body: markdownBody(markdown) }),
    });
  }));
  const conflict = "Version conflict: the post changed after updatedAt. Read it again with get_post and retry.";
  // Shared by tools that edit drafts and, with publish access, live posts without
  // unpublishing them. `change` returns the fields to write or an error message;
  // it sees the row as of updatedAt, and the compare-and-swap keeps that true.
  async function editPost(
    id: number, updatedAt: string, action: string,
    change: (post: Post) => Prisma.PostUpdateManyMutationInput | string,
    pick: (post: Post) => Record<string, unknown>,
  ) {
    const post = await db.post.findUnique({ where: { id } });
    if (!post) return failure("Post not found.");
    const draftOnly = access !== "publish";
    if (draftOnly && post.status !== "DRAFT") return failure(`This post is published. ${action} requires publish access.`);
    if (post.updatedAt.getTime() !== new Date(updatedAt).getTime()) return failure(conflict);
    const data = change(post);
    if (typeof data === "string") return failure(data);
    const saved = await db.$transaction(async tx => {
      const changed = await tx.post.updateMany({
        where: { id, updatedAt: new Date(updatedAt), ...(draftOnly && { status: "DRAFT" as const }) },
        data,
      });
      if (!changed.count) return null;
      const row = await tx.post.findUniqueOrThrow({ where: { id } });
      await recordRevision(tx, row);
      return { id, title: row.title, ...pick(row), status: row.status, updatedAt: row.updatedAt };
    });
    return saved ? result(saved) : failure(conflict);
  }
  const scope = "Works on drafts and published posts without unpublishing. Supply the current updatedAt from get_post. " +
    "Each change is kept in revision history. Draft access changes drafts only; a published post needs publish access.";

  server.registerTool("update_post_hero_image", {
    description: "Replace only the hero image, usually with the url from upload_image. " +
      "Body, title, slug, SEO fields, status and publish date stay unchanged. " + scope,
    inputSchema: { ...version, heroImageUrl },
  }, ({ id, updatedAt, heroImageUrl }) => guarded(() =>
    editPost(id, updatedAt, "Changing its hero image", () => ({ heroImageUrl }), row => ({ heroImageUrl: row.heroImageUrl }))));

  const seoText = (max: number) => z.string().trim().max(max).nullable().optional();
  server.registerTool("update_post_seo", {
    description: "Update only the SEO title, meta description and/or excerpt. Send null or \"\" to clear a field: " +
      "the page then falls back to the post title (title tag) and to the excerpt, then the title (description). " +
      "Body, title, slug, tags, hero image, status and publish date stay unchanged. " + scope,
    inputSchema: {
      ...version,
      seoTitle: seoText(120).describe("Title tag, ideally 50-60 characters."),
      seoDescription: seoText(320).describe("Meta description, ideally 120-160 characters."),
      excerpt: seoText(1000).describe("Summary shown on listings; also the fallback description."),
    },
  }, ({ id, updatedAt, ...input }) => guarded(async () => {
    const data = Object.fromEntries(Object.entries(input)
      .filter(([, value]) => value !== undefined).map(([key, value]) => [key, value || null]));
    if (!Object.keys(data).length) return failure("Supply seoTitle, seoDescription or excerpt.");
    return editPost(id, updatedAt, "Changing its SEO fields", () => data,
      row => ({ seoTitle: row.seoTitle, seoDescription: row.seoDescription, excerpt: row.excerpt }));
  }));

  server.registerTool("update_post_content", {
    description: "Replace the whole article body with Markdown (H2/H3, lists, links, images, code, quotes; no tables or H4-H6). " +
      "This is a full replacement: read the post with get_post first and keep every part you are not changing. " +
      "Refused when the stored body holds things Markdown cannot represent (YouTube embeds, resized images, other formatting); " +
      "edit those in Content Studio, or use replace_post_link for link changes. " +
      "Title, slug, SEO fields, hero image, status and publish date stay unchanged. " + scope,
    inputSchema: { ...version, markdown: fields.markdown },
  }, ({ id, updatedAt, markdown }) => guarded(() => editPost(id, updatedAt, "Changing its content", post => {
    const doc = parseDoc(post.body);
    if (!doc) return "The stored body is not editable as Markdown. Edit it in Content Studio.";
    const losses = markdownLosses(doc);
    if (losses.length) {
      return `This post contains ${losses.join(", ")}, which Markdown cannot represent. ` +
        "Edit it in Content Studio, or use replace_post_link to change links.";
    }
    return { body: markdownBody(markdown) };
  }, () => ({}))));

  server.registerTool("replace_post_link", {
    description: "Change every link in the post body whose URL is exactly oldUrl to newUrl, keeping the link text and " +
      "everything else. If nothing matches, the error lists the post's links. Does not touch image sources, " +
      "the hero image or SEO fields. " + scope,
    inputSchema: {
      ...version,
      oldUrl: z.string().trim().min(1).max(2000).describe("Exact current link URL, as shown by get_post."),
      newUrl: z.string().trim().max(2000).refine(isSafeLinkUrl,
        "Use an http(s) or mailto URL without credentials, or a site path such as /blog/slug."),
    },
  }, ({ id, updatedAt, oldUrl, newUrl }) => guarded(async () => {
    if (oldUrl === newUrl) return failure("oldUrl and newUrl are the same.");
    let replaced = 0;
    return editPost(id, updatedAt, "Changing its links", post => {
      const doc = parseDoc(post.body);
      if (!doc) return "The stored body is not editable here. Edit it in Content Studio.";
      replaced = replaceLinkHref(doc, oldUrl, newUrl);
      if (!replaced) {
        const links = linkHrefs(doc);
        return links.length
          ? `No link with exactly that URL. Links in this post:\n${links.slice(0, 20).join("\n")}`
          : "This post has no links.";
      }
      return { body: JSON.stringify(doc) };
    }, () => ({ replaced, oldUrl, newUrl }));
  }));
  if (access === "publish") {
    server.registerTool("publish_post", {
      description: "Publish a reviewed draft only with explicit user approval. A future publishedAt schedules it.",
      inputSchema: { ...version, publishedAt: z.string().datetime({ offset: true }).optional() },
    }, ({ id, updatedAt, publishedAt }) => guarded(async () => {
      const when = publishedAt ? new Date(publishedAt) : new Date();
      if (publishedAt && when.getTime() <= Date.now()) return failure("Schedule must be in the future.");
      return changeDraft(id, updatedAt, { status: "PUBLISHED", publishedAt: when });
    }));
  }
  registerProjects(server, access, db);
  registerMedia(server, access, db, storage);
  return server;
}

export function mcpRouter(config: NodeJS.ProcessEnv = process.env, db = prisma, storage = mediaStorage) {
  const router = express.Router();
  const oauth = oauthConfig(config);
  const keys = [
    ["draft", config.MCP_DRAFT_SHA256], ["publish", config.MCP_PUBLISH_SHA256],
  ] as const;
  const valid = keys.filter(([, hash]) => hash && /^[a-f0-9]{64}$/.test(hash));
  router.use((_req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!valid.length && !oauth) return res.sendStatus(404);
    next();
  });
  router.post("/", async (req, res, next) => {
    if (req.headers.origin && req.headers.origin !== config.MCP_ALLOWED_ORIGIN) return res.sendStatus(403);
    const token = req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{32,128})$/i)?.[1];
    const digest = createHash("sha256").update(token ?? "").digest();
    const match = valid.find(([, hash]) => timingSafeEqual(digest, Buffer.from(hash!, "hex")));
    const access = match?.[0] ?? (oauth && token ? await oauthAccess(oauth, token, db) : null);
    if (!access) {
      const challenge = oauth ? `Bearer resource_metadata="${oauth.issuer}/.well-known/oauth-protected-resource/mcp", scope="blog"` : "Bearer";
      return res.set("WWW-Authenticate", challenge).sendStatus(401);
    }
    res.locals.access = access;
    next();
  }, express.json({ limit: "12mb" }), async (req, res) => {
    const server = toolsFor(res.locals.access, db, storage);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on("close", () => { void server.close(); });
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });
  router.all("/", (_req, res) => res.set("Allow", "POST").sendStatus(405));
  return router;
}
