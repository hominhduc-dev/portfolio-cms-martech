import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";
import { normalizeTags } from "./posts";

const router = Router();

/** Every tag in use, with how many posts carry it. */
router.get("/", async (_req, res) => {
  const rows = await prisma.$queryRaw<{ tag: string; count: number }[]>`
    SELECT tag, COUNT(*)::int AS count
    FROM "Post", unnest("tags") AS tag
    GROUP BY tag
    ORDER BY count DESC, lower(tag)
  `;
  res.json({ data: rows });
});

const mergeSchema = z.object({
  sources: z.array(z.string().min(1)).min(1).max(50),
  target: z.string().trim().min(1).max(60),
});

/**
 * Renames tags. With one source this is a rename; with several it merges them
 * into the target. Matching is case-insensitive, so it also fixes casing.
 */
router.post("/merge", async (req, res) => {
  const parsed = mergeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid tag merge" });
  const { target } = parsed.data;
  const sources = new Set(parsed.data.sources.map((t) => t.trim().toLowerCase()));

  const result = await replaceTags(sources, (tags) =>
    normalizeTags(tags.map((t) => (sources.has(t.toLowerCase()) ? target : t))),
  );
  res.json(result);
});

const deleteSchema = z.object({ tag: z.string().min(1) });

/** Removes a tag from every post. */
router.post("/delete", async (req, res) => {
  const parsed = deleteSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid tag" });
  const lower = parsed.data.tag.trim().toLowerCase();

  const result = await replaceTags(new Set([lower]), (tags) => tags.filter((t) => t.toLowerCase() !== lower));
  res.json(result);
});

async function replaceTags(match: Set<string>, transform: (tags: string[]) => string[]) {
  const posts = await prisma.post.findMany({ select: { id: true, slug: true, tags: true } });
  const affected = posts.filter((p) => p.tags.some((t) => match.has(t.toLowerCase())));
  await prisma.$transaction(
    affected.map((post) => prisma.post.update({ where: { id: post.id }, data: { tags: transform(post.tags) } })),
  );
  return { updated: affected.length, slugs: affected.map((p) => p.slug) };
}

export default router;
