import { Router } from "express";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../db";

const router = Router();

function firstString(value: unknown) {
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" ? first : "";
}

// List messages: ?status=unread|read|all&q=&page=&pageSize=
router.get("/", async (req, res) => {
  const page = Math.max(parseInt(firstString(req.query.page), 10) || 1, 1);
  const pageSize = Math.min(Math.max(parseInt(firstString(req.query.pageSize), 10) || 20, 1), 100);
  const status = firstString(req.query.status);
  const q = firstString(req.query.q).trim();

  const where: Prisma.ContactMessageWhereInput = {
    ...(status === "unread" ? { readAt: null } : status === "read" ? { readAt: { not: null } } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { message: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total, unread] = await Promise.all([
    prisma.contactMessage.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.contactMessage.count({ where }),
    prisma.contactMessage.count({ where: { readAt: null } }),
  ]);
  res.json({ data: items, meta: { page, pageSize, total, unread } });
});

router.get("/unread-count", async (_req, res) => {
  const unread = await prisma.contactMessage.count({ where: { readAt: null } });
  res.json({ unread });
});

const bulkSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(200),
  action: z.enum(["read", "unread", "delete"]),
});

router.post("/bulk", async (req, res) => {
  const parsed = bulkSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid bulk request" });
  const { ids, action } = parsed.data;

  const result =
    action === "delete"
      ? await prisma.contactMessage.deleteMany({ where: { id: { in: ids } } })
      : await prisma.contactMessage.updateMany({
          where: { id: { in: ids } },
          data: { readAt: action === "read" ? new Date() : null },
        });
  res.json({ updated: result.count });
});

const patchSchema = z.object({ read: z.boolean() });

router.patch("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid id" });
  const parsed = patchSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid payload" });

  const result = await prisma.contactMessage.updateMany({
    where: { id },
    data: { readAt: parsed.data.read ? new Date() : null },
  });
  if (!result.count) return res.status(404).json({ error: "Message not found" });
  res.json(await prisma.contactMessage.findUnique({ where: { id } }));
});

router.delete("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid id" });
  const result = await prisma.contactMessage.deleteMany({ where: { id } });
  if (!result.count) return res.status(404).json({ error: "Message not found" });
  res.json({ success: true });
});

export default router;
