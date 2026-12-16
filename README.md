# Jenny Blog – Dev & Test Guide

Landing page + blog with admin, built on Next.js/React (TS) and an Express API (PostgreSQL via Prisma).

## Stack
- Frontend: Next.js App Router, React 19, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, Tiptap.
- Backend: Node.js, Express, Prisma, PostgreSQL, Zod validation, JWT auth, Supabase Storage (uploads), Nodemailer (contact email).

## Requirements
- Node.js 22.14+ and npm.
- PostgreSQL reachable at your `DATABASE_URL` (default dev: `postgresql://postgres:06062005@localhost:5432/jenny_blog`).

## Setup
1) Install deps: `npm install`
2) Copy env: `cp example_env.txt .env` and set values (DB, JWT_SECRET, Supabase, SMTP).
3) Prisma:
   - Generate client: `npm run prisma:generate`
   - Migrate: `npm run prisma:migrate -- --name init` (or your migration name)
   - Seed admin: `npm run prisma:seed` (uses ADMIN_USERNAME/PASSWORD from `.env`)

## Running locally
- Backend API (port 4000): `npm run dev:server`
  - Health check: `GET http://localhost:4000/api/health`
- Frontend (port 3000): `npm run dev`
  - API base defaults to `http://localhost:4000/api`; override via `API_URL` if needed.
- Run both: open two terminals (one for API, one for frontend).

## Admin & Blog
- Admin UI: `http://localhost:3000/admin/login`, then `/admin/posts`, `/admin/posts/new`, `/admin/posts/:id`, `/admin/tags`, `/admin/projects`, `/admin/landing`, `/admin/media`, `/admin/contacts`, `/admin/account`.
- The post editor autosaves unsaved edits to the server (restored on the next visit, from any device), keeps the last 50 saved versions (History), and has its own SEO fields (meta title, meta description, OG image, canonical URL). Changing the slug of a post that was public keeps the old URL working with a 308 redirect.
- Default admin (from `.env.example`): `admin / 06062005`
- Blog: `/blog`, detail `/blog/:slug` (public, published posts only).

### Key API routes
- Auth: `POST /api/auth/login` → JWT
- Public blog: `GET /api/posts`, `GET /api/posts/:slug`
- Admin session: `POST /api/auth/login` sets the httpOnly `admin_session` cookie; `GET /api/auth/me`; `POST /api/auth/logout` (signs out every session of the account); `POST /api/auth/password` (`{ currentPassword, newPassword }`; at least 10 characters, at most 72 bytes; signs out every other session). In the studio: **Account** page. A forgotten password is reset with `npm run prisma:seed` and a new `ADMIN_PASSWORD`
- Admin blog (session cookie): `GET/POST/PUT/DELETE /api/admin/posts`, `GET /api/admin/posts/:id`. Cookie-authenticated writes must send `X-Requested-With`.
- Public posts include only `PUBLISHED` posts whose `publishedAt` has been reached, so a future `publishedAt` schedules a post.
- Admin posts, more: `POST /api/admin/posts/bulk` (`publish`, `unpublish`, `delete`, `addTags`, `removeTags`), `GET/PUT/DELETE /api/admin/posts/autosave/:id|new`, `GET /api/admin/posts/:id/revisions[/:revisionId]`. `PUT` with `baseUpdatedAt` answers 409 when the post changed since.
- Tags: `GET /api/admin/tags`, `POST /api/admin/tags/merge` (`{ sources, target }`, also used to rename), `POST /api/admin/tags/delete`.
- Upload (Supabase): `POST /api/admin/upload` (form-data `file`, optional `label`, `alt`) → `{ url, path, mediaId, media }`. JPEG, PNG, GIF, WebP or AVIF up to 8 MB, checked by file content (no SVG). Images except GIFs are resized to fit 2400 px, converted to WebP and stripped of metadata (EXIF, GPS).
- Media library: `GET /api/admin/upload?page&pageSize&q`, `PATCH /api/admin/upload/:id` (`label`, `alt`), `GET /api/admin/upload/:id/usage`, `DELETE /api/admin/upload/:id` (409 with the list of uses while posts or the site still use the image; `?force=1` deletes anyway).
- Contact inbox: `GET /api/admin/contact?status=all|unread|read&q&page`, `GET /api/admin/contact/unread-count`, `PATCH /api/admin/contact/:id` (`{ read }`), `POST /api/admin/contact/bulk` (`read`, `unread`, `delete`), `DELETE /api/admin/contact/:id`.
- Site assets: `GET /api/site/assets`, `PUT /api/admin/site/assets/:key`
- Contact form: `POST /api/contact` (stores DB, emails if SMTP set)

## Environment variables (main)
- `DATABASE_URL` - Postgres connection
- `JWT_SECRET` - strong secret for admin JWT
- `PORT` - API port (default 4000)
- `CORS_ORIGIN` - origins allowed to call the API from a browser (comma-separated). Empty: any origin in development, same-origin only in production. `*` is ignored.
- `TRUST_PROXY` - Express `trust proxy` value (e.g. `1` or `loopback`) so login rate limiting sees client IPs behind a reverse proxy
- `COOKIE_SECURE` - send the session cookie only over HTTPS (default: on when `NODE_ENV=production`)
- `SITE_URL` - public site URL (used for sitemap links)
- `SITE_NOINDEX` - `true` on a staging server: every page answers `noindex` and robots.txt disallows all (Vercel preview deployments do this on their own)
- `GOOGLE_SITE_VERIFICATION`, `BING_SITE_VERIFICATION` (optional) - Search Console / Bing Webmaster verification tokens, rendered as meta tags
- `API_URL` - Express endpoint including `/api`. Next.js forwards browser requests to this URL.
- Supabase uploads: `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_BUCKET`
- SMTP (optional): `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `EMAIL_TO`
- Admin seed: `ADMIN_USERNAME`, `ADMIN_PASSWORD`

## Testing quickstart (Postman/curl)
- Login: `POST http://localhost:4000/api/auth/login` with `{"username":"username1","password":"12345"}`. Postman keeps the returned `admin_session` cookie; add `X-Requested-With: postman` to admin POST/PUT/DELETE requests.
- Five wrong passwords for one account (or twenty from one IP) block sign-in for 15 minutes; restarting the backend clears the counters.
- Contact form: `POST http://localhost:4000/api/contact` with `{"name":"Tester","email":"me@example.com","message":"Hi"}`.

## Deployment notes (VPS)
- Keep `.env` outside VCS; set `DATABASE_URL`, `JWT_SECRET`, Supabase, SMTP.
- Run migrations on deploy: `npm run prisma:migrate -- --name deploy` (or `prisma migrate deploy` in CI).
- Start Express before building. Set `SITE_URL` to the public frontend origin for canonical URLs and sitemap links. Set `API_URL` to the reachable Express endpoint.
- Run `npm run build` then `npm start` behind the reverse proxy on port 3000. The home page, post list, projects, sitemap and RSS feed revalidate after 60 seconds.

## SEO
- `/sitemap.xml` lists the pages, every published post (with cover images) and indexed tag pages; posts whose canonical URL points elsewhere are left out. Submit it in Search Console.
- `/robots.txt` blocks `/api/`; `/admin` and `/api` also answer `X-Robots-Tag: noindex`.
- `/feed.xml` is an RSS 2.0 feed of the latest 50 posts, linked from every page's `<head>` (use it for newsletters or n8n/Zapier "new post" automations).
- JSON-LD: `WebSite` + `Person` on the home page, `Blog` + breadcrumbs on `/blog`, `BlogPosting` + breadcrumbs on posts, `CollectionPage` on `/projects`. LinkedIn/GitHub/X… links in the menu or footer become the person's `sameAs` profiles.
- A post's SEO title from the editor is used as-is; without one the title reads `<post title> | Nhan Ho`. Descriptions are trimmed to 160 characters.
- Share images: every page gets a generated 1200×630 PNG card (`/og/home`, `/og/blog`, `/og/projects`, `/og/post/<slug>`, `/og/tag/<tag>`) in Be Vietnam Pro, so Vietnamese titles render correctly (font in `assets/fonts`, SIL OFL). An OG image set in the post editor still takes precedence over the generated card.
- Tag pages: `/blog/tag/<tag>` lists a tag's posts, with `CollectionPage` JSON-LD and breadcrumbs. Tags that differ only in case share one page. A tag with fewer than 2 posts answers `noindex, follow` and is left out of the sitemap. Tag chips, card badges and article headers link to these pages.
