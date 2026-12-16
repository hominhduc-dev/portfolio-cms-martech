import { Router } from "express";
import { PostStatus, type Post, type Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db";
import { estimatePostReadingMinutes } from "../../../src/lib/reading-time.ts";
import { deleteFromSupabase } from "../storage";

const postsRouter = Router();
const adminPostsRouter = Router();

const MAX_REVISIONS_PER_POST = 50;
const MAX_BULK_IDS = 100;

const tagsSchema = z
  .union([z.array(z.string()), z.string()])
  .optional()
  .transform((value) => {
    if (!value) return [];
    const list = Array.isArray(value) ? value : value.split(",");
    return normalizeTags(list);
  });

/** Trims tags and drops empty and duplicate (case-insensitive) entries. */
export function normalizeTags(tags: string[]) {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim().slice(0, 60);
    const key = tag.toLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
  }
  return out;
}

/** Optional text: undefined leaves the field alone, "" or null clears it. */
const clearableText = (max: number) =>
  z
    .union([z.string().max(max), z.null()])
    .optional()
    .transform((value) => (value === undefined ? undefined : value?.trim() || null));

const clearableUrl = z
  .union([z.string().max(2000), z.null()])
  .optional()
  .transform((value) => (value === undefined ? undefined : value?.trim() || null))
  .refine((value) => !value || /^https?:\/\/\S+$/i.test(value), "Must be an http(s) URL");

const postInputSchema = z.object({
  title: z.string().trim().min(1).max(300),
  slug: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/i, "Slug must contain only letters, numbers, and dashes")
    .optional(),
  excerpt: clearableText(1000),
  body: z.string().min(1),
  tags: tagsSchema,
  heroImageUrl: clearableUrl,
  heroImagePath: clearableText(500),
  featured: z.boolean().optional(),
  status: z.nativeEnum(PostStatus).default(PostStatus.PUBLISHED),
  // A future date schedules the post; null means "when it is published".
  publishedAt: z.string().datetime({ offset: true }).nullable().optional(),
  seoTitle: clearableText(120),
  seoDescription: clearableText(320),
  ogImageUrl: clearableUrl,
  canonicalUrl: clearableUrl,
  // updatedAt the editor loaded; a mismatch means someone saved in between.
  baseUpdatedAt: z.string().datetime({ offset: true }).optional(),
});

export function slugify(value: string) {
  return (
    value
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "") || "post"
  );
}

async function generateUniqueSlug(title: string, provided?: string, excludeId?: number) {
  const base = (provided || slugify(title)).toLowerCase();
  let candidate = base;
  let counter = 1;

  while (true) {
    const existing = await prisma.post.findFirst({
      where: { slug: candidate, NOT: excludeId ? { id: excludeId } : undefined },
      select: { id: true },
    });
    if (!existing) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
}

/**
 * A post is publicly visible only when it is PUBLISHED and its publish date has
 * been reached. A future publishedAt therefore schedules the post.
 */
export function publiclyVisiblePostWhere(now = new Date()): Prisma.PostWhereInput {
  return {
    status: PostStatus.PUBLISHED,
    OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
  };
}

const isPubliclyVisible = (post: Pick<Post, "status" | "publishedAt">, now = new Date()) =>
  post.status === PostStatus.PUBLISHED && (!post.publishedAt || post.publishedAt <= now);

/** The editable fields of a post, as stored in a revision. */
export function snapshotOf(post: Post) {
  return {
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    body: post.body,
    tags: post.tags,
    heroImageUrl: post.heroImageUrl,
    heroImagePath: post.heroImagePath,
    featured: post.featured,
    status: post.status,
    publishedAt: post.publishedAt?.toISOString() ?? null,
    seoTitle: post.seoTitle,
    seoDescription: post.seoDescription,
    ogImageUrl: post.ogImageUrl,
    canonicalUrl: post.canonicalUrl,
  };
}

export async function recordRevision(tx: Prisma.TransactionClient, post: Post) {
  const data = snapshotOf(post);
  const last = await tx.postRevision.findFirst({
    where: { postId: post.id },
    orderBy: { id: "desc" },
    select: { data: true },
  });
  if (last && JSON.stringify(last.data) === JSON.stringify(data)) return;

  await tx.postRevision.create({ data: { postId: post.id, data } });

  const stale = await tx.postRevision.findMany({
    where: { postId: post.id },
    orderBy: { id: "desc" },
    skip: MAX_REVISIONS_PER_POST,
    select: { id: true },
  });
  if (stale.length) {
    await tx.postRevision.deleteMany({ where: { id: { in: stale.map((r) => r.id) } } });
  }
}

/** Deletes an image from storage unless the media library still lists it. */
async function deleteUnmanagedImage(path?: string | null) {
  if (!path) return;
  const managed = await prisma.media.findFirst({ where: { path }, select: { id: true } });
  if (!managed) await deleteFromSupabase(path);
}

function firstString(value: unknown) {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" ? first : "";
}

function parsePagination(queryPage?: unknown, queryPageSize?: unknown) {
  const page = Math.max(parseInt(firstString(queryPage), 10) || 1, 1);
  const pageSize = Math.min(Math.max(parseInt(firstString(queryPageSize), 10) || 10, 1), 50);
  return { page, pageSize };
}

function parseStatus(value?: unknown) {
  const raw = firstString(value);
  if (!raw) return undefined;
  const upper = raw.toUpperCase();
  if (upper === "PUBLISHED") return PostStatus.PUBLISHED;
  if (upper === "DRAFT") return PostStatus.DRAFT;
  return undefined;
}

function parseId(value: string) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

const searchWhere = (q: string): Prisma.PostWhereInput =>
  q
    ? {
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { excerpt: { contains: q, mode: "insensitive" } },
          { body: { contains: q, mode: "insensitive" } },
        ],
      }
    : {};

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

postsRouter.get("/", async (req, res) => {
  const { page, pageSize } = parsePagination(req.query.page, req.query.pageSize);
  const q = firstString(req.query.q);
  const tags = tagsSchema.parse(req.query.tags || req.query.tag);

  const where: Prisma.PostWhereInput = {
    AND: [publiclyVisiblePostWhere(), searchWhere(q)],
    ...(tags.length ? { tags: { hasSome: tags } } : undefined),
  };

  const orderBy: Prisma.PostOrderByWithRelationInput[] = [
    { featured: "desc" },
    { publishedAt: "desc" },
    { createdAt: "desc" },
  ];
  const range = { skip: (page - 1) * pageSize, take: pageSize };

  if (req.query.summary === "1") {
    const [posts, total] = await Promise.all([
      prisma.post.findMany({ where, orderBy, ...range, select: { title: true, slug: true } }),
      prisma.post.count({ where }),
    ]);
    return res.json({ data: posts, meta: { page, pageSize, total } });
  }

  const [posts, total] = await Promise.all([
    prisma.post.findMany({ where, orderBy, ...range }),
    prisma.post.count({ where }),
  ]);
  // Lists show cards, not articles: send the reading time instead of the body,
  // which keeps the response small (Next caches fetch responses only up to 2 MB).
  const cards = posts.map(({ body, ...post }) => ({ ...post, readingMinutes: estimatePostReadingMinutes(body) }));
  res.json({ data: cards, meta: { page, pageSize, total } });
});

postsRouter.get("/:slug", async (req, res) => {
  const slug = req.params.slug;

  const post = await prisma.post.findFirst({
    where: { slug, ...publiclyVisiblePostWhere() },
  });
  if (post) return res.json(post);

  // An old slug of a renamed post: tell the page where the post lives now.
  const redirect = await prisma.postSlugRedirect.findUnique({
    where: { fromSlug: slug },
    include: { post: { select: { slug: true, status: true, publishedAt: true } } },
  });
  if (redirect && isPubliclyVisible(redirect.post)) {
    return res.status(404).json({ error: "Post moved", redirectTo: redirect.post.slug });
  }

  res.status(404).json({ error: "Post not found" });
});

// ---------------------------------------------------------------------------
// Admin: list, bulk, autosave (registered before "/:id")
// ---------------------------------------------------------------------------

const listSelect = {
  id: true,
  title: true,
  slug: true,
  excerpt: true,
  tags: true,
  heroImageUrl: true,
  featured: true,
  status: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.PostSelect;

adminPostsRouter.get("/", async (req, res) => {
  const { page, pageSize } = parsePagination(req.query.page, req.query.pageSize);
  const q = firstString(req.query.q);
  const tags = tagsSchema.parse(req.query.tags || req.query.tag);
  const status = parseStatus(req.query.status);

  const where: Prisma.PostWhereInput = {
    ...(status ? { status } : undefined),
    ...searchWhere(q),
    ...(tags.length ? { tags: { hasSome: tags } } : undefined),
  };

  const [posts, total, counts] = await Promise.all([
    prisma.post.findMany({
      where,
      select: listSelect,
      orderBy: [{ featured: "desc" }, { updatedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.post.count({ where }),
    prisma.post.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  const byStatus = Object.fromEntries(counts.map((c) => [c.status, c._count._all]));
  res.json({
    data: posts,
    meta: {
      page,
      pageSize,
      total,
      published: byStatus[PostStatus.PUBLISHED] ?? 0,
      drafts: byStatus[PostStatus.DRAFT] ?? 0,
    },
  });
});

const bulkSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("publish"), ids: z.array(z.number().int().positive()).min(1).max(MAX_BULK_IDS) }),
  z.object({ action: z.literal("unpublish"), ids: z.array(z.number().int().positive()).min(1).max(MAX_BULK_IDS) }),
  z.object({ action: z.literal("delete"), ids: z.array(z.number().int().positive()).min(1).max(MAX_BULK_IDS) }),
  z.object({
    action: z.enum(["addTags", "removeTags"]),
    ids: z.array(z.number().int().positive()).min(1).max(MAX_BULK_IDS),
    tags: z.array(z.string()).min(1).max(20),
  }),
]);

adminPostsRouter.post("/bulk", async (req, res) => {
  const parsed = bulkSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid bulk request", details: parsed.error.flatten() });
  }
  const input = parsed.data;
  const posts = await prisma.post.findMany({
    where: { id: { in: input.ids } },
    select: { id: true, slug: true, tags: true, heroImagePath: true, publishedAt: true },
  });
  const ids = posts.map((p) => p.id);
  const slugs = posts.map((p) => p.slug);

  if (input.action === "publish") {
    const now = new Date();
    await prisma.$transaction([
      prisma.post.updateMany({
        where: { id: { in: ids }, publishedAt: null },
        data: { status: PostStatus.PUBLISHED, publishedAt: now },
      }),
      prisma.post.updateMany({
        where: { id: { in: ids }, publishedAt: { not: null } },
        data: { status: PostStatus.PUBLISHED },
      }),
    ]);
  } else if (input.action === "unpublish") {
    await prisma.post.updateMany({
      where: { id: { in: ids } },
      data: { status: PostStatus.DRAFT, publishedAt: null },
    });
  } else if (input.action === "delete") {
    await prisma.$transaction([
      prisma.editorAutosave.deleteMany({ where: { key: { in: ids.map((id) => `post:${id}`) } } }),
      prisma.post.deleteMany({ where: { id: { in: ids } } }),
    ]);
    for (const post of posts) await deleteUnmanagedImage(post.heroImagePath);
  } else {
    const changes = normalizeTags(input.tags);
    const lower = new Set(changes.map((t) => t.toLowerCase()));
    await prisma.$transaction(
      posts.map((post) =>
        prisma.post.update({
          where: { id: post.id },
          data: {
            tags:
              input.action === "addTags"
                ? normalizeTags([...post.tags, ...changes])
                : post.tags.filter((t) => !lower.has(t.toLowerCase())),
          },
        }),
      ),
    );
  }

  res.json({ updated: ids.length, slugs });
});

const autosaveKey = (raw: string) => {
  if (raw === "new") return "post:new";
  const id = parseId(raw);
  return id ? `post:${id}` : null;
};

const autosaveSchema = z.object({
  data: z.record(z.unknown()),
  baseUpdatedAt: z.string().datetime({ offset: true }).nullable().optional(),
});

adminPostsRouter.get("/autosave/:key", async (req, res) => {
  const key = autosaveKey(req.params.key);
  if (!key) return res.status(400).json({ error: "Invalid autosave key" });
  const autosave = await prisma.editorAutosave.findUnique({ where: { key } });
  res.json({ data: autosave });
});

adminPostsRouter.put("/autosave/:key", async (req, res) => {
  const key = autosaveKey(req.params.key);
  if (!key) return res.status(400).json({ error: "Invalid autosave key" });
  const parsed = autosaveSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid autosave payload" });
  if (JSON.stringify(parsed.data.data).length > 2_000_000) {
    return res.status(413).json({ error: "Autosave is too large" });
  }

  const data = parsed.data.data as Prisma.InputJsonObject;
  const baseUpdatedAt = parsed.data.baseUpdatedAt ? new Date(parsed.data.baseUpdatedAt) : null;
  const saved = await prisma.editorAutosave.upsert({
    where: { key },
    create: { key, data, baseUpdatedAt },
    update: { data, baseUpdatedAt },
    select: { updatedAt: true },
  });
  res.json({ updatedAt: saved.updatedAt });
});

adminPostsRouter.delete("/autosave/:key", async (req, res) => {
  const key = autosaveKey(req.params.key);
  if (!key) return res.status(400).json({ error: "Invalid autosave key" });
  await prisma.editorAutosave.deleteMany({ where: { key } });
  res.json({ success: true });
});

// ---------------------------------------------------------------------------
// Admin: single post
// ---------------------------------------------------------------------------

adminPostsRouter.get("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });

  const post = await prisma.post.findUnique({
    where: { id },
    include: { slugRedirects: { select: { fromSlug: true }, orderBy: { createdAt: "desc" } } },
  });
  if (!post) return res.status(404).json({ error: "Post not found" });
  const { slugRedirects, ...rest } = post;
  res.json({ ...rest, previousSlugs: slugRedirects.map((r) => r.fromSlug) });
});

adminPostsRouter.get("/:id/revisions", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });

  const revisions = await prisma.postRevision.findMany({
    where: { postId: id },
    orderBy: { id: "desc" },
  });
  res.json({
    data: revisions.map((rev) => {
      const data = rev.data as { title?: string; status?: string; slug?: string; body?: string };
      return {
        id: rev.id,
        createdAt: rev.createdAt,
        title: data.title ?? "",
        status: data.status ?? "DRAFT",
        slug: data.slug ?? "",
        size: data.body?.length ?? 0,
      };
    }),
  });
});

adminPostsRouter.get("/:id/revisions/:revisionId", async (req, res) => {
  const id = parseId(req.params.id);
  const revisionId = parseId(req.params.revisionId);
  if (!id || !revisionId) return res.status(400).json({ error: "Invalid id" });

  const revision = await prisma.postRevision.findFirst({ where: { id: revisionId, postId: id } });
  if (!revision) return res.status(404).json({ error: "Revision not found" });
  res.json(revision);
});

adminPostsRouter.post("/", async (req, res) => {
  const parsed = postInputSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
  }

  const input = parsed.data;
  const slug = await generateUniqueSlug(input.title, input.slug);
  const publishedAt =
    input.status === PostStatus.PUBLISHED ? (input.publishedAt ? new Date(input.publishedAt) : new Date()) : null;

  const created = await prisma.$transaction(async (tx) => {
    const post = await tx.post.create({
      data: {
        title: input.title,
        slug,
        excerpt: input.excerpt ?? null,
        body: input.body,
        tags: input.tags || [],
        heroImageUrl: input.heroImageUrl ?? null,
        heroImagePath: input.heroImagePath ?? null,
        featured: input.featured ?? false,
        status: input.status,
        publishedAt,
        seoTitle: input.seoTitle ?? null,
        seoDescription: input.seoDescription ?? null,
        ogImageUrl: input.ogImageUrl ?? null,
        canonicalUrl: input.canonicalUrl ?? null,
      },
    });
    // The new post owns this slug now, even if it used to redirect elsewhere.
    await tx.postSlugRedirect.deleteMany({ where: { fromSlug: slug } });
    await tx.editorAutosave.deleteMany({ where: { key: "post:new" } });
    await recordRevision(tx, post);
    return post;
  });

  res.status(201).json({ ...created, previousSlugs: [] });
});

adminPostsRouter.put("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });

  const parsed = postInputSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
  }
  const input = parsed.data;

  const existing = await prisma.post.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: "Post not found" });

  if (input.baseUpdatedAt && new Date(input.baseUpdatedAt).getTime() !== existing.updatedAt.getTime()) {
    return res.status(409).json({
      error: "This post was saved somewhere else after you opened it.",
      updatedAt: existing.updatedAt,
    });
  }

  const slug =
    input.title || input.slug ? await generateUniqueSlug(input.title || existing.title, input.slug, id) : existing.slug;

  const nextStatus = input.status || existing.status;
  let publishedAt = existing.publishedAt;
  if (nextStatus === PostStatus.DRAFT) {
    publishedAt = null;
  } else if (input.publishedAt) {
    publishedAt = new Date(input.publishedAt);
  } else if (input.publishedAt === null || !publishedAt) {
    publishedAt = new Date();
  }

  const wasPublic = existing.status === PostStatus.PUBLISHED || existing.publishedAt !== null;

  const updated = await prisma.$transaction(async (tx) => {
    const post = await tx.post.update({
      where: { id },
      data: {
        title: input.title ?? existing.title,
        slug,
        excerpt: input.excerpt === undefined ? existing.excerpt : input.excerpt,
        body: input.body ?? existing.body,
        tags: input.tags ?? existing.tags,
        heroImageUrl: input.heroImageUrl === undefined ? existing.heroImageUrl : input.heroImageUrl,
        heroImagePath: input.heroImagePath === undefined ? existing.heroImagePath : input.heroImagePath,
        featured: input.featured ?? existing.featured,
        status: nextStatus,
        publishedAt,
        seoTitle: input.seoTitle === undefined ? existing.seoTitle : input.seoTitle,
        seoDescription: input.seoDescription === undefined ? existing.seoDescription : input.seoDescription,
        ogImageUrl: input.ogImageUrl === undefined ? existing.ogImageUrl : input.ogImageUrl,
        canonicalUrl: input.canonicalUrl === undefined ? existing.canonicalUrl : input.canonicalUrl,
      },
    });

    if (slug !== existing.slug) {
      await tx.postSlugRedirect.deleteMany({ where: { fromSlug: slug } });
      if (wasPublic) {
        // Links to the old URL keep working: /blog/<old> redirects here.
        await tx.postSlugRedirect.upsert({
          where: { fromSlug: existing.slug },
          create: { fromSlug: existing.slug, postId: id },
          update: { postId: id },
        });
      }
    }

    // Status-only changes (publish/unpublish buttons) are not content edits.
    if (input.body !== undefined || input.title !== undefined) {
      await tx.editorAutosave.deleteMany({ where: { key: `post:${id}` } });
      await recordRevision(tx, post);
    }

    const redirects = await tx.postSlugRedirect.findMany({
      where: { postId: id },
      select: { fromSlug: true },
      orderBy: { createdAt: "desc" },
    });
    return { ...post, previousSlugs: redirects.map((r) => r.fromSlug) };
  });

  res.json({ ...updated, previousSlug: slug !== existing.slug ? existing.slug : undefined });
});

adminPostsRouter.delete("/:id", async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: "Invalid id" });

  const existing = await prisma.post.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: "Post not found" });

  await prisma.$transaction([
    prisma.editorAutosave.deleteMany({ where: { key: `post:${id}` } }),
    prisma.post.delete({ where: { id } }),
  ]);
  await deleteUnmanagedImage(existing.heroImagePath);

  res.json({ success: true });
});

export { postsRouter, adminPostsRouter };
