import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";

const sitePublicRouter = Router();
const siteAdminRouter = Router();

const defaultContent = {
  heroTitle: "Build Systems That",
  heroHighlight: "Scale Your Business",
  heroSubtitle:
    "I help online businesses build stable systems around email marketing, CRM, and n8n automation - so they can grow without breaking.",
  heroPrimaryText: "Let's Work Together",
  heroPrimaryLink: "/#contact",
  heroSecondaryText: "Explore Guides",
  heroSecondaryLink: "/blog",

  aboutBadge: "About Me",
  aboutTitle: "Where Marketing Meets Engineering",
  aboutDescription: [
    "I'm Nhan Ho - a marketing operations specialist who taught himself software engineering. I bridge the gap between business strategy and technical execution.",
    "On this site, you'll learn how all parts of a company connect, from campaigns to backend workflows. I share my journey of moving from marketing into software engineering.",
    "My mission is to teach marketers and founders how to enter this technical side of the industry with clear guides, real examples, and services you can hire me for.",
  ],
  aboutImageUrl: "/profile_image.jpg",
  aboutJobTitle: "Marketing Ops & Engineer",

  ctaTitle: "Ready to Build Systems That Scale?",
  ctaSubtitle:
    "Let's talk about how I can help you connect your marketing and engineering—or teach you how to do it yourself.",
  ctaPrimaryText: "Get in Touch",
  ctaPrimaryLink: "/#contact",
  ctaSecondaryText: "Read the Guides",
  ctaSecondaryLink: "/blog",
};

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
  const record = await prisma.siteContent.findUnique({ where: { key: "landing" } });
  const data = (record?.data as Record<string, unknown>) || {};
  return { ...defaultContent, ...data };
}

sitePublicRouter.get("/assets", async (_req, res) => {
  const assets = await prisma.siteAsset.findMany();
  res.json({ data: assets });
});

sitePublicRouter.get("/", async (_req, res) => {
  const content = await getSiteContent();
  const services = await prisma.service.findMany({
    where: { published: true },
    orderBy: { order: "asc" },
  });
  const journey = await prisma.journeyItem.findMany({
    where: { published: true },
    orderBy: { order: "asc" },
  });
  res.json({ content, services, journey });
});

siteAdminRouter.get("/", async (_req, res) => {
  const content = await getSiteContent();
  const services = await prisma.service.findMany({ orderBy: { order: "asc" } });
  const journey = await prisma.journeyItem.findMany({ orderBy: { order: "asc" } });
  res.json({ content, services, journey });
});

siteAdminRouter.put("/content", async (req, res) => {
  const parsed = contentSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
  }
  const record = await prisma.siteContent.upsert({
    where: { key: "landing" },
    create: { key: "landing", data: parsed.data },
    update: { data: parsed.data },
  });
  res.json({ content: record.data });
});

siteAdminRouter.post("/services", async (req, res) => {
  const parsed = serviceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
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
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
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
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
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
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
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
    return res.status(400).json({ error: "Invalid payload", details: parsed.error.flatten() });
  }

  const asset = await prisma.siteAsset.upsert({
    where: { key },
    create: { key, url: parsed.data.url, path: parsed.data.path },
    update: { url: parsed.data.url, path: parsed.data.path },
  });

  res.json(asset);
});

export { sitePublicRouter, siteAdminRouter };
