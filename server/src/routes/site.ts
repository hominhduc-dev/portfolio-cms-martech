import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";

const sitePublicRouter = Router();
const siteAdminRouter = Router();

import { defaultContent, landingSchema } from "../../../src/lib/landing.ts";
import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";

const contentSchema = z.object({
  heroTitle: z.string().min(1),
  heroHighlight: z.string().min(1),
  heroSubtitle: z.string().min(1),
  heroPrimaryText: z.string().min(1),
  heroPrimaryLink: z.string().min(1),
  heroSecondaryText: z.string().min(1),
  heroSecondaryLink: z.string().min(1),
  aboutBadge: z.string().min(1),
  aboutTitle: z.string().min(1),
  aboutDescription: z.array(z.string().min(1)).min(1),
  aboutImageUrl: z.string().optional().nullable(),
  aboutJobTitle: z.string().min(1),
  ctaTitle: z.string().min(1),
  ctaSubtitle: z.string().min(1),
  ctaPrimaryText: z.string().min(1),
  ctaPrimaryLink: z.string().min(1),
  ctaSecondaryText: z.string().min(1),
  ctaSecondaryLink: z.string().min(1),
});

const serviceSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  icon: z.string().optional().nullable(),
  order: z.number().int().nonnegative().optional(),
  published: z.boolean().optional(),
});

const journeySchema = z.object({
  title: z.string().min(1),
  subtitle: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  category: z.string().optional().nullable(),
  order: z.number().int().nonnegative().optional(),
  published: z.boolean().optional(),
});

const assetSchema = z.object({
  url: z.string().url(),
  path: z.string().optional(),
});

async function getSiteContent() {
  const record = await prisma.siteContent.findUnique({
    where: { key: "landing" },
  });
  const data = (record?.data as Record<string, unknown>) || {};
  return { ...defaultContent, ...data };
}

sitePublicRouter.get("/assets", async (_req, res) => {
  const assets = await prisma.siteAsset.findMany();
  res.json({ data: assets });
});

sitePublicRouter.get("/", async (_req, res) => {
  const [copy, layout, services, journey] = await prisma.$transaction(
    [
      prisma.siteContent.findUnique({ where: { key: "landing" } }),
      prisma.siteContent.findUnique({ where: { key: "landing-design" } }),
      prisma.service.findMany({
        where: { published: true },
        orderBy: [{ order: "asc" }, { id: "asc" }],
      }),
      prisma.journeyItem.findMany({
        where: { published: true },
        orderBy: [{ order: "asc" }, { id: "asc" }],
      }),
    ],
    { isolationLevel: "RepeatableRead" },
  );
  res.json({
    content: { ...defaultContent, ...(copy?.data as object) },
    services,
    journey,
    design: layout?.data,
  });
});

async function snapshot(tx: Prisma.TransactionClient) {
  const [copy, layout, services, journey] = await Promise.all([
    tx.siteContent.findUnique({ where: { key: "landing" } }),
    tx.siteContent.findUnique({ where: { key: "landing-design" } }),
    tx.service.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }] }),
    tx.journeyItem.findMany({ orderBy: [{ order: "asc" }, { id: "asc" }] }),
  ]);
  const revision = createHash("sha256")
    .update(JSON.stringify([copy, layout, services, journey]))
    .digest("hex");
  return {
    revision,
    content: { ...defaultContent, ...(copy?.data as object) },
    design: layout?.data,
    services,
    journey,
  };
}

siteAdminRouter.get("/studio", async (_req, res) => {
  res.json(
    await prisma.$transaction(snapshot, {
      isolationLevel: "RepeatableRead",
      timeout: 30000,
    }),
  );
});

siteAdminRouter.put("/studio", async (req, res) => {
  const parsed = landingSchema.safeParse(req.body);
  if (!parsed.success)
    return res
      .status(400)
      .json({ error: "Invalid landing page", details: parsed.error.flatten() });
  const { content, design, services, journey } = parsed.data;
  try {
    const result = await prisma.$transaction(
      async (tx) => {
        const before = await snapshot(tx);
        if (before.revision !== req.body.revision) return null;
        for (const [rows, old] of [
          [services, before.services],
          [journey, before.journey],
        ] as const) {
          const ids = rows.flatMap((row) => (row.id ? [row.id] : []));
          if (
            new Set(ids).size !== ids.length ||
            ids.some((id) => !old.some((row) => row.id === id))
          )
            return null;
        }
        for (const [key, data] of [
          ["landing", content],
          ["landing-design", design],
        ] as const) {
          await tx.siteContent.upsert({
            where: { key },
            create: { key, data },
            update: { data },
          });
        }
        const removeServices = before.services.filter(
          (old) => !services.some((s) => s.id === old.id),
        );
        const removeJourney = before.journey.filter(
          (old) => !journey.some((j) => j.id === old.id),
        );
        if (removeServices.length)
          await tx.service.deleteMany({
            where: { id: { in: removeServices.map((row) => row.id) } },
          });
        if (removeJourney.length)
          await tx.journeyItem.deleteMany({
            where: { id: { in: removeJourney.map((row) => row.id) } },
          });
        for (const [order, { id, ...fields }] of services.entries()) {
          const data = { ...fields, order };
          if (id) await tx.service.update({ where: { id }, data });
          else await tx.service.create({ data });
        }
        for (const [order, { id, ...fields }] of journey.entries()) {
          const data = { ...fields, order };
          if (id) await tx.journeyItem.update({ where: { id }, data });
          else await tx.journeyItem.create({ data });
        }
        return snapshot(tx);
      },
      { isolationLevel: "Serializable", timeout: 45000 },
    );
    if (!result)
      return res
        .status(409)
        .json({ error: "The page changed. Reload before publishing." });
    res.json(result);
  } catch (error) {
    if ((error as { code?: string }).code === "P2034")
      return res
        .status(409)
        .json({ error: "Concurrent edit. Reload before publishing." });
    throw error;
  }
});

siteAdminRouter.get("/", async (_req, res) => {
  const content = await getSiteContent();
  const services = await prisma.service.findMany({ orderBy: { order: "asc" } });
  const journey = await prisma.journeyItem.findMany({
    orderBy: { order: "asc" },
  });
  res.json({ content, services, journey });
});

siteAdminRouter.put("/content", async (req, res) => {
  const parsed = contentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Invalid payload", details: parsed.error.flatten() });
  }
  const data = { ...(await getSiteContent()), ...parsed.data };
  const valid = landingSchema.shape.content.safeParse({
    ...data,
    aboutImageUrl: data.aboutImageUrl ?? "",
  });
  if (!valid.success) return res.status(400).json({ error: "Invalid content" });
  const record = await prisma.siteContent.upsert({
    where: { key: "landing" },
    create: { key: "landing", data: valid.data },
    update: { data: valid.data },
  });
  res.json({ content: record.data });
});

siteAdminRouter.post("/services", async (req, res) => {
  const parsed = serviceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Invalid payload", details: parsed.error.flatten() });
  }
  const service = await prisma.service.create({
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      icon: parsed.data.icon || undefined,
      order: parsed.data.order ?? 0,
      published: parsed.data.published ?? true,
    },
  });
  res.json(service);
});

siteAdminRouter.put("/services/:id", async (req, res) => {
  const id = Number(req.params.id);
  const parsed = serviceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Invalid payload", details: parsed.error.flatten() });
  }
  const service = await prisma.service.update({
    where: { id },
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      icon: parsed.data.icon || undefined,
      order: parsed.data.order ?? 0,
      published: parsed.data.published ?? true,
    },
  });
  res.json(service);
});

siteAdminRouter.delete("/services/:id", async (req, res) => {
  const id = Number(req.params.id);
  await prisma.service.delete({ where: { id } });
  res.json({ success: true });
});

siteAdminRouter.post("/journey", async (req, res) => {
  const parsed = journeySchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Invalid payload", details: parsed.error.flatten() });
  }
  const item = await prisma.journeyItem.create({
    data: {
      title: parsed.data.title,
      subtitle: parsed.data.subtitle || undefined,
      description: parsed.data.description || undefined,
      category: parsed.data.category || undefined,
      order: parsed.data.order ?? 0,
      published: parsed.data.published ?? true,
    },
  });
  res.json(item);
});

siteAdminRouter.put("/journey/:id", async (req, res) => {
  const id = Number(req.params.id);
  const parsed = journeySchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Invalid payload", details: parsed.error.flatten() });
  }
  const item = await prisma.journeyItem.update({
    where: { id },
    data: {
      title: parsed.data.title,
      subtitle: parsed.data.subtitle || undefined,
      description: parsed.data.description || undefined,
      category: parsed.data.category || undefined,
      order: parsed.data.order ?? 0,
      published: parsed.data.published ?? true,
    },
  });
  res.json(item);
});

siteAdminRouter.delete("/journey/:id", async (req, res) => {
  const id = Number(req.params.id);
  await prisma.journeyItem.delete({ where: { id } });
  res.json({ success: true });
});

siteAdminRouter.put("/assets/:key", async (req, res) => {
  const key = req.params.key;
  const parsed = assetSchema.safeParse(req.body);
  if (!parsed.success) {
    return res
      .status(400)
      .json({ error: "Invalid payload", details: parsed.error.flatten() });
  }

  const asset = await prisma.siteAsset.upsert({
    where: { key },
    create: { key, url: parsed.data.url, path: parsed.data.path },
    update: { url: parsed.data.url, path: parsed.data.path },
  });

  res.json(asset);
});

export { sitePublicRouter, siteAdminRouter };
