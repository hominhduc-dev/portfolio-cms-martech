# Jenny Blog – Dev & Test Guide

Landing page + blog with admin, built on Vite/React (TS) and an Express API (PostgreSQL via Prisma).

## Stack
- Frontend: Vite, React 18, TypeScript, Tailwind CSS, shadcn/ui, React Router, TanStack Query, Tiptap.
- Backend: Node.js, Express, Prisma, PostgreSQL, Zod validation, JWT auth, Supabase Storage (uploads), Nodemailer (contact email).

## Requirements
- Node.js 18+ and npm.
- PostgreSQL reachable at your `DATABASE_URL` (default dev: `postgresql://postgres:06062005@localhost:5432/jenny_blog`).

## Setup
1) Install deps: `npm install`
2) Copy env: `cp .env.example .env` and set values (DB, JWT_SECRET, Supabase, SMTP).
3) Prisma:
   - Generate client: `npm run prisma:generate`
   - Migrate: `npm run prisma:migrate -- --name init` (or your migration name)
   - Seed admin: `npm run prisma:seed` (uses ADMIN_USERNAME/PASSWORD from `.env`)

## Running locally
- Backend API (port 4000): `npm run dev:server`
  - Health check: `GET http://localhost:4000/api/health`
- Frontend (port 8080): `npm run dev`
  - API base defaults to `http://localhost:4000/api`; override via `VITE_API_URL` if needed.
- Run both: open two terminals (one for API, one for frontend).

## Admin & Blog
- Admin UI: `http://localhost:8080/admin/login`
- Default admin (from `.env.example`): `admin / 06062005`
- Blog: `/blog`, detail `/blog/:slug` (public, published posts only).

### Key API routes
- Auth: `POST /api/auth/login` → JWT
- Public blog: `GET /api/posts`, `GET /api/posts/:slug`
- Admin blog (Bearer): `GET/POST/PUT/DELETE /api/admin/posts`, `GET /api/admin/posts/:id`
- Upload (Supabase): `POST /api/admin/upload` (form-data `file`) → `{ url, path, mediaId }`
- Site assets: `GET /api/site/assets`, `PUT /api/admin/site/assets/:key`
- Contact form: `POST /api/contact` (stores DB, emails if SMTP set)

## Environment variables (main)
- `DATABASE_URL` - Postgres connection
- `JWT_SECRET` - strong secret for admin JWT
- `PORT` - API port (default 4000)
- `CORS_ORIGIN` - allowed origins (comma-separated)
- `SITE_URL` - public site URL (used for sitemap links)
- `VITE_SITE_URL` - frontend base URL for canonical tags
- Supabase uploads: `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_BUCKET`
- SMTP (optional): `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `EMAIL_TO`
- Admin seed: `ADMIN_USERNAME`, `ADMIN_PASSWORD`

## Testing quickstart (Postman/curl)
- Login: `POST http://localhost:4000/api/auth/login` with `{"username":"username1","password":"12345"}`
- Use returned token as `Authorization: Bearer <token>` for admin routes.
- Contact form: `POST http://localhost:4000/api/contact` with `{"name":"Tester","email":"me@example.com","message":"Hi"}`.

## Deployment notes (VPS)
- Keep `.env` outside VCS; set `DATABASE_URL`, `JWT_SECRET`, Supabase, SMTP.
- Run migrations on deploy: `npm run prisma:migrate -- --name deploy` (or `prisma migrate deploy` in CI).
- Start API with a process manager (pm2/systemd); serve frontend as static build from `npm run build` via nginx/cdn.***
