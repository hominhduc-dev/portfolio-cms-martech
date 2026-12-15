import { Router } from "express";
import { PostStatus, type Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db";
import { deleteFromSupabase } from "../storage";

const postsRouter = Router();
const adminPostsRouter = Router();

const tagsSchema = z
  .union([z.array(z.string()), z.string()])
  .optional()
  .transform((value) => {
    if (!value) return [];
    if (Array.isArray(value)) return value.filter(Boolean);
    return value
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
  });

const postInputSchema = z.object({
  title: z.string().min(1),
  slug: z
    .string()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/i, "Slug must contain only letters, numbers, and dashes")
    .optional(),
  excerpt: z.string().optional(),
  body: z.string().min(1),
  tags: tagsSchema,
  heroImageUrl: z.string().url().optional(),
  heroImagePath: z.string().optional(),
  featured: z.boolean().optional(),
  status: z.nativeEnum(PostStatus).default(PostStatus.PUBLISHED),
  publishedAt: z.string().datetime().optional(),
});

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "") || "post";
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

postsRouter.get("/", async (req, res) => {
  const { page, pageSize } = parsePagination(req.query.page, req.query.pageSize);
  const q = firstString(req.query.q);
  const tags = tagsSchema.parse(req.query.tags || req.query.tag);

  const where: Prisma.PostWhereInput = {
    AND: [publiclyVisiblePostWhere()],
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { excerpt: { contains: q, mode: "insensitive" } },
            { body: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined),
    ...(tags.length ? { tags: { hasSome: tags } } : undefined),
  };

  const [posts, total] = await Promise.all([
    prisma.post.findMany({
      where,
      orderBy: [{ featured: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
      ...(req.query.summary === "1" ? { select: { title:true,slug:true } } : {}),
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.post.count({ where }),
  ]);

  res.json({ data: posts, meta: { page, pageSize, total } });
});

postsRouter.get("/:slug", async (req, res) => {
  const slug = req.params.slug;

  const post = await prisma.post.findFirst({
    where: { slug, ...publiclyVisiblePostWhere() },
  });

  if (!post) {
    return res.status(404).json({ error: "Post not found" });
  }

  res.json(post);
});

adminPostsRouter.get("/", async (req, res) => {
  const { page, pageSize } = parsePagination(req.query.page, req.query.pageSize);
  const q = firstString(req.query.q);
  const tags = tagsSchema.parse(req.query.tags || req.query.tag);
  const status = parseStatus(req.query.status);

  const where: Prisma.PostWhereInput = {
    ...(status ? { status } : undefined),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { excerpt: { contains: q, mode: "insensitive" } },
            { body: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined),
    ...(tags.length ? { tags: { hasSome: tags } } : undefined),
  };

  const [posts, total] = await Promise.all([
    prisma.post.findMany({
      where,
      orderBy: [{ featured: "desc" }, { updatedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.post.count({ where }),
  ]);

  res.json({ data: posts, meta: { page, pageSize, total } });
});

adminPostsRouter.get("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (Number.isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const post = await prisma.post.findUnique({ where: { id } });
  if (!post) return res.status(404).json({ error: "Post not found" });
  res.json(post);
});

adminPostsRouter.post("/", async (req, res) => {
  const parsed = postInputSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
  }

  const input = parsed.data;
  const slug = await generateUniqueSlug(input.title, input.slug);
  const publishedAt = input.status === PostStatus.PUBLISHED ? input.publishedAt ?? new Date() : null;

  const created = await prisma.post.create({
    data: {
      title: input.title,
      slug,
      excerpt: input.excerpt,
      body: input.body,
      tags: input.tags || [],
      heroImageUrl: input.heroImageUrl,
      heroImagePath: input.heroImagePath,
      featured: input.featured ?? false,
      status: input.status,
      publishedAt,
    },
  });

  res.status(201).json(created);
});

adminPostsRouter.put("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (Number.isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const parsed = postInputSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
  }
  const input = parsed.data;

  const existing = await prisma.post.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: "Post not found" });

  const slug = input.title || input.slug ? await generateUniqueSlug(input.title || existing.title, input.slug, id) : existing.slug;

  let publishedAt = existing.publishedAt;
  const nextStatus = input.status || existing.status;
  if (nextStatus === PostStatus.PUBLISHED && !publishedAt) {
    publishedAt = new Date();
  }
  if (nextStatus === PostStatus.DRAFT) {
    publishedAt = null;
  }
  if (input.publishedAt) {
    publishedAt = new Date(input.publishedAt);
  }

  const updated = await prisma.post.update({
    where: { id },
    data: {
      title: input.title ?? existing.title,
      slug,
      excerpt: input.excerpt ?? existing.excerpt,
      body: input.body ?? existing.body,
      tags: input.tags ?? existing.tags,
      heroImageUrl: input.heroImageUrl ?? existing.heroImageUrl,
      heroImagePath: input.heroImagePath ?? existing.heroImagePath,
      featured: input.featured ?? existing.featured,
      status: nextStatus,
      publishedAt,
    },
  });

  res.json(updated);
});

adminPostsRouter.delete("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (Number.isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const existing = await prisma.post.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: "Post not found" });

  await prisma.$transaction([prisma.post.delete({ where: { id } })]);
  await deleteFromSupabase(existing.heroImagePath);

  res.json({ success: true });
});

export { postsRouter, adminPostsRouter };
