import { oauthConfig, oauthRouter } from "./oauth.ts";
import express from "express";
import { mcpRouter } from "./mcp.ts";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./env.ts";
// import dotenv from 'dotenv'
import authRouter from "./routes/auth.ts";
import contactRouter from "./routes/contact.ts";
import adminContactRouter from "./routes/contact-admin.ts";
import { postsRouter, adminPostsRouter } from "./routes/posts.ts";
import { projectsRouter, adminProjectsRouter } from "./routes/projects.ts";
import uploadRouter from "./routes/upload.ts";
import tagsRouter from "./routes/tags.ts";
import { requireAuth } from "./auth.ts";
import { siteAdminRouter, sitePublicRouter } from "./routes/site.ts";
import { prisma } from "./db.ts";
import sitemapRouter from "./routes/sitemap.ts";
// dotenv.config()
const app = express();

if (env.TRUST_PROXY) {
  const hops = Number(env.TRUST_PROXY);
  app.set("trust proxy", Number.isInteger(hops) ? hops : env.TRUST_PROXY);
}

const isProduction = process.env.NODE_ENV === "production";
const corsEntries = env.CORS_ORIGIN.split(",")
  .map((o) => o.trim().replace(/\/$/, ""))
  .filter(Boolean);
const corsOrigins = corsEntries.filter((o) => o !== "*");

if (corsEntries.includes("*")) {
  console.warn('CORS_ORIGIN "*" is ignored: list the allowed origins explicitly.');
}
if (!corsOrigins.length && isProduction) {
  console.warn("CORS_ORIGIN is empty: browsers on other origins cannot call this API.");
}

app.use(helmet());
const oauth = oauthConfig(process.env);
if (oauth) app.use(oauthRouter(oauth));
app.use("/mcp", mcpRouter());

app.use(
  cors({
    // No list: allow any origin in development, none (same-origin only) in production.
    origin: corsOrigins.length ? corsOrigins : !isProduction,
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  }),
);
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/sitemap.xml", sitemapRouter);

app.use("/api/auth", authRouter);
app.use("/api/contact", contactRouter);
app.use("/api/posts", postsRouter);
app.use("/api/projects", projectsRouter);
app.use("/api/site", sitePublicRouter);

app.use("/api/admin/posts", requireAuth, adminPostsRouter);
app.use("/api/admin/projects", requireAuth, adminProjectsRouter);
app.use("/api/admin/upload", requireAuth, uploadRouter);
app.use("/api/admin/tags", requireAuth, tagsRouter);
app.use("/api/admin/contact", requireAuth, adminContactRouter);
app.use("/api/admin/site", requireAuth, siteAdminRouter);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("Unhandled error", err);
  res.status(500).json({ error: "Internal server error" });
});

const server = app.listen(env.PORT, () => {
  console.log(`API server listening on port ${env.PORT}`);
});

process.on("SIGTERM", async () => {
  await prisma.$disconnect();
  server.close();
});

process.on("SIGINT", async () => {
  await prisma.$disconnect();
  server.close(() => process.exit(0));
});
