import { Router } from "express";
import { prisma } from "../db";
import { env } from "../env";
import { publiclyVisiblePostWhere } from "./posts";

const sitemapRouter = Router();

const escapeXml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const formatDate = (date?: Date | null) => {
  if (!date) return undefined;
  return date.toISOString();
};

sitemapRouter.get("/", async (req, res) => {
  const baseUrl = (env.SITE_URL || `${req.protocol}://${req.get("host") || ""}`).replace(/\/$/, "");

  const [posts, projects] = await Promise.all([
    prisma.post.findMany({
      where: publiclyVisiblePostWhere(),
      select: { slug: true, updatedAt: true, publishedAt: true },
    }),
    prisma.project.findMany({
      where: { published: true },
      select: { updatedAt: true },
    }),
  ]);

  const staticUrls = [
    { loc: `${baseUrl}/`, changefreq: "weekly", priority: "1.0" },
    { loc: `${baseUrl}/blog`, changefreq: "weekly", priority: "0.8" },
    { loc: `${baseUrl}/projects`, changefreq: "monthly", priority: "0.7" },
  ];

  const projectLastmod = projects.reduce<Date | null>((latest, project) => {
    if (!project.updatedAt) return latest;
    if (!latest || project.updatedAt > latest) return project.updatedAt;
    return latest;
  }, null);

  if (projectLastmod) {
    staticUrls[2] = { ...staticUrls[2], lastmod: formatDate(projectLastmod) };
  }

  const postUrls = posts.map((post) => ({
    loc: `${baseUrl}/blog/${post.slug}`,
    changefreq: "monthly",
    priority: "0.6",
    lastmod: formatDate(post.updatedAt || post.publishedAt),
  }));

  const urlEntries = [...staticUrls, ...postUrls]
    .map((entry) => {
      const lastmod = entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : "";
      return `
  <url>
    <loc>${escapeXml(entry.loc)}</loc>
    ${lastmod}
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`;
    })
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlEntries}
</urlset>`;

  res.setHeader("Content-Type", "application/xml");
  res.send(xml);
});

export default sitemapRouter;
