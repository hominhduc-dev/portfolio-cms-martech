import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { ContentError, guarded, result, failure, type Access } from "./mcp-common.ts";

const id = z.number().int().positive();
const version = { id, updatedAt: z.string().datetime({ offset: true }) };
const keySchema = z.object(version);
const order = z.number().int().min(0).max(2147483647);
const text = (limit: number) => z.string().trim().min(1).max(limit);
const fields = z.object({
  title: text(300), summary: text(5000), year: text(40), role: text(200),
  tags: z.array(text(60)).max(40).optional(),
  highlights: z.array(text(1000)).max(50).optional(),
  link: z.string().url().max(2000).regex(/^https?:\/\//i).nullable().optional(),
});
const stale = "Missing, stale or inaccessible project. Read it again before changing it.";

export function registerProjects(server: McpServer, access: Access, db: PrismaClient) {
  server.registerTool("list_projects", {
    description: "List Work portfolio projects, including unpublished projects, in display order.",
    inputSchema: { offset: z.number().int().min(0).default(0) },
  }, ({ offset }) => guarded(async () => result(await db.project.findMany({
    skip: offset, take: 20, orderBy: [{ order: "asc" }, { createdAt: "desc" }, { id: "desc" }],
    select: { id: true, title: true, order: true, published: true, updatedAt: true },
  }))));
  server.registerTool("get_project", {
    description: "Read a Work project and its updatedAt version.", inputSchema: { id },
  }, ({ id }) => guarded(async () => {
    const project = await db.project.findUnique({ where: { id } });
    return project ? result(project) : failure("Project not found.");
  }));
  server.registerTool("create_project", {
    description: "Create a hidden Work project. Use publish_project separately.",
    inputSchema: fields.shape,
  }, (data) => guarded(async () => result(await db.project.create({
    data: { ...data, tags: data.tags ?? [], highlights: data.highlights ?? [], published: false },
  }))));

  async function change(key: z.infer<typeof keySchema>, data: Prisma.ProjectUpdateManyMutationInput, published?: boolean) {
    const project = await db.$transaction(async tx => {
      const changed = await tx.project.updateMany({
        where: { id: key.id, updatedAt: new Date(key.updatedAt), published }, data,
      });
      return changed.count ? tx.project.findUniqueOrThrow({ where: { id: key.id } }) : null;
    });
    return project ? result(project) : failure(stale);
  }
  server.registerTool("update_project", {
    description: "Edit Work fields using current updatedAt. Only publish access can edit visible projects. Set link to null to remove it.",
    inputSchema: { ...version, ...fields.partial().shape },
  }, ({ id, updatedAt, ...data }) => guarded(async () => {
    if (!Object.keys(data).length) return failure("Supply at least one field.");
    return change({ id, updatedAt }, data, access === "draft" ? false : undefined);
  }));
  if (access !== "publish") return;
  for (const published of [true, false]) {
    server.registerTool(published ? "publish_project" : "unpublish_project", {
      description: published ? "Show a reviewed project in Work." : "Hide a project without deleting it.",
      inputSchema: version,
    }, key => guarded(() => change(key, { published }, !published)));
  }
  server.registerTool("reorder_projects", {
    description: "Atomically set display positions for the supplied Work projects. Lower order appears first. Include current updatedAt for each.",
    inputSchema: { projects: z.array(z.object({ ...version, order })).min(1).max(100) },
  }, ({ projects }) => guarded(async () => {
    if (new Set(projects.map(p => p.id)).size !== projects.length) return failure("Duplicate project ID.");
    return result(await db.$transaction(async tx => {
      for (const item of projects.sort((a,b) => a.id - b.id)) {
        const change = await tx.project.updateMany({
          where: { id: item.id, updatedAt: new Date(item.updatedAt) }, data: { order: item.order },
        });
        if (!change.count) throw new ContentError(stale);
      }
      return tx.project.findMany({
        where: { id: { in: projects.map(p => p.id) } }, orderBy: { order: "asc" },
        select: { id: true, order: true, updatedAt: true },
      });
    }));
  }));
}
