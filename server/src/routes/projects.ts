import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";

const projectsRouter = Router();
const adminProjectsRouter = Router();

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

const highlightsSchema = z
  .union([z.array(z.string()), z.string()])
  .optional()
  .transform((value) => {
    if (!value) return [];
    if (Array.isArray(value)) return value.filter(Boolean);
    return value
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  });

const optionalUrl = z.preprocess((value) => {
  if (typeof value === "string" && value.trim() === "") return undefined;
  return value;
}, z.string().url().optional());

const projectInputSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  year: z.string().min(1),
  role: z.string().min(1),
  tags: tagsSchema,
  highlights: highlightsSchema,
  link: optionalUrl,
  order: z.number().int().optional(),
  published: z.boolean().optional(),
});

projectsRouter.get("/", async (_req, res) => {
  const projects = await prisma.project.findMany({
    where: { published: true },
    orderBy: [{ order: "asc" }, { createdAt: "desc" }],
  });
  res.json({ data: projects });
});

adminProjectsRouter.get("/", async (_req, res) => {
  const projects = await prisma.project.findMany({
    orderBy: [{ order: "asc" }, { updatedAt: "desc" }],
  });
  res.json({ data: projects });
});

adminProjectsRouter.post("/", async (req, res) => {
  const parsed = projectInputSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
  }
  const input = parsed.data;
  const created = await prisma.project.create({
    data: {
      title: input.title,
      summary: input.summary,
      year: input.year,
      role: input.role,
      tags: input.tags || [],
      highlights: input.highlights || [],
      link: input.link,
      order: input.order ?? 0,
      published: input.published ?? true,
    },
  });
  res.status(201).json(created);
});

adminProjectsRouter.put("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (Number.isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const parsed = projectInputSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
  }
  const input = parsed.data;

  const existing = await prisma.project.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: "Project not found" });

  const updated = await prisma.project.update({
    where: { id },
    data: {
      title: input.title ?? existing.title,
      summary: input.summary ?? existing.summary,
      year: input.year ?? existing.year,
      role: input.role ?? existing.role,
      tags: input.tags ?? existing.tags,
      highlights: input.highlights ?? existing.highlights,
      link: input.link ?? existing.link,
      order: input.order ?? existing.order,
      published: input.published ?? existing.published,
    },
  });

  res.json(updated);
});

adminProjectsRouter.delete("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (Number.isNaN(id)) return res.status(400).json({ error: "Invalid id" });

  const existing = await prisma.project.findUnique({ where: { id } });
  if (!existing) return res.status(404).json({ error: "Project not found" });

  await prisma.project.delete({ where: { id } });
  res.json({ success: true });
});

export { projectsRouter, adminProjectsRouter };
