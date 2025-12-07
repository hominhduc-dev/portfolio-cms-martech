import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db";

const sitePublicRouter = Router();
const siteAdminRouter = Router();

sitePublicRouter.get("/assets", async (_req, res) => {
  const assets = await prisma.siteAsset.findMany();
  res.json({ data: assets });
});

const assetSchema = z.object({
  url: z.string().url(),
  path: z.string().optional(),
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
