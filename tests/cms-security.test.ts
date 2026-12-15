import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import jwt from "jsonwebtoken";
import { once } from "node:events";
import type { AddressInfo } from "node:net";
import sharp from "sharp";

// Modules under test read the environment at import time. Keep them away from
// the real .env (server/src/env.ts loads dotenv/config): dotenv never overwrites
// a variable that is already set, even to "", and the config path points nowhere.
process.env.DOTENV_CONFIG_PATH = "tests/.env.does-not-exist";
process.env.DATABASE_URL = "postgresql://test:test@127.0.0.1:1/test";
process.env.JWT_SECRET = "test-secret";
process.env.SUPABASE_URL = "";
process.env.SUPABASE_KEY = "";
process.env.SUPABASE_BUCKET = "";

const { createAttemptLimiter } = await import("../server/src/rate-limit.ts");
const { sniffImageType } = await import("../server/src/image-type.ts");
const { createRequireAuth, parseCookies, signToken, SESSION_COOKIE } = await import("../server/src/auth.ts");
const { publiclyVisiblePostWhere } = await import("../server/src/routes/posts.ts");
const { default: uploadRouter } = await import("../server/src/routes/upload.ts");
const { newPasswordProblem } = await import("../server/src/routes/auth.ts");

async function serve(app: express.Express) {
  const server = app.listen(0);
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  return { base: `http://127.0.0.1:${port}`, close: () => server.close() };
}

test("login limiter blocks after max failures and frees the key after the window", () => {
  let now = 1_000;
  const limiter = createAttemptLimiter({ max: 3, windowMs: 60_000, now: () => now });
  for (let i = 0; i < 3; i++) {
    assert.equal(limiter.retryAfter("admin"), 0);
    limiter.fail("admin");
  }
  assert.equal(limiter.retryAfter("admin"), 60);
  assert.equal(limiter.retryAfter("someone-else"), 0);

  now += 59_000;
  assert.equal(limiter.retryAfter("admin"), 1);
  now += 1_000;
  assert.equal(limiter.retryAfter("admin"), 0);

  limiter.fail("admin");
  limiter.reset("admin");
  assert.equal(limiter.retryAfter("admin"), 0);
});

test("image sniffing accepts real images and rejects SVG, HTML and disguised files", () => {
  const pad = (bytes: number[]) => Buffer.from([...bytes, ...new Array(16).fill(0)]);
  assert.equal(sniffImageType(pad([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(sniffImageType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), "image/png");
  assert.equal(sniffImageType(Buffer.from("GIF89a......")), "image/gif");
  assert.equal(sniffImageType(Buffer.from("RIFF\0\0\0\0WEBPVP8 ")), "image/webp");
  assert.equal(sniffImageType(Buffer.from("\0\0\0\x1cftypavif\0\0\0\0")), "image/avif");

  assert.equal(sniffImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>')), null);
  assert.equal(sniffImageType(Buffer.from("<html><script>alert(1)</script></html>")), null);
  assert.equal(sniffImageType(Buffer.alloc(0)), null);
});

test("cookie header parsing", () => {
  assert.deepEqual(parseCookies(undefined), {});
  assert.deepEqual(parseCookies("a=1; admin_session=x.y.z; b=hello%20world"), {
    a: "1",
    admin_session: "x.y.z",
    b: "hello world",
  });
});

test("requireAuth: cookie or bearer, CSRF header on writes, revoked versions refused", async () => {
  let tokenVersion = 0;
  const requireAuth = createRequireAuth(async (id) => (id === 1 ? tokenVersion : null));
  const app = express();
  app.all("/x", requireAuth, (_req, res) => {
    res.json({ ok: true });
  });
  const { base, close } = await serve(app);

  try {
    const token = signToken({ id: 1, username: "admin", tokenVersion: 0 });
    const cookie = `${SESSION_COOKIE}=${token}`;
    const call = (method: string, headers: Record<string, string> = {}) =>
      fetch(`${base}/x`, { method, headers }).then((r) => r.status);

    assert.equal(await call("GET"), 401);
    assert.equal(await call("GET", { cookie }), 200);
    assert.equal(await call("GET", { authorization: `Bearer ${token}` }), 200);

    // Cookie writes need the CSRF header; bearer writes do not.
    assert.equal(await call("POST", { cookie }), 403);
    assert.equal(await call("POST", { cookie, "x-requested-with": "fetch" }), 200);
    assert.equal(await call("PUT", { authorization: `Bearer ${token}` }), 200);

    assert.equal(await call("GET", { cookie: `${SESSION_COOKIE}=garbage` }), 401);

    // Tokens from before this change carry no version and are refused.
    const legacy = jwt.sign({ sub: 1, username: "admin" }, "test-secret");
    assert.equal(await call("GET", { authorization: `Bearer ${legacy}` }), 401);

    // Signing out bumps the version: the old token stops working.
    tokenVersion = 1;
    assert.equal(await call("GET", { cookie }), 401);

    // Unknown user.
    const stranger = signToken({ id: 2, username: "ghost", tokenVersion: 0 });
    assert.equal(await call("GET", { authorization: `Bearer ${stranger}` }), 401);
  } finally {
    close();
  }
});

test("upload rejects non-images before they reach storage", async () => {
  const app = express();
  app.use("/upload", uploadRouter);
  app.use((_err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(500).json({ error: "unhandled" });
  });
  const { base, close } = await serve(app);

  const send = async (bytes: Buffer, type: string, name: string) => {
    const form = new FormData();
    form.append("file", new Blob([bytes], { type }), name);
    const res = await fetch(`${base}/upload`, { method: "POST", body: form });
    return { status: res.status, body: (await res.json()) as { error?: string } };
  };

  try {
    const svg = await send(Buffer.from("<svg><script>alert(1)</script></svg>"), "image/svg+xml", "x.svg");
    assert.equal(svg.status, 400);
    assert.match(svg.body.error ?? "", /Unsupported file type/);

    const disguised = await send(Buffer.from("<html><script>alert(1)</script></html>"), "image/png", "x.png");
    assert.equal(disguised.status, 400);
    assert.match(disguised.body.error ?? "", /not a valid image/);

    const big = await send(Buffer.alloc(8 * 1024 * 1024 + 1), "image/png", "big.png");
    assert.equal(big.status, 413);

    // A PNG header with garbage after it cannot be decoded.
    const broken = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new Array(32).fill(0)]);
    const damaged = await send(broken, "image/png", "broken.png");
    assert.equal(damaged.status, 400);
    assert.match(damaged.body.error ?? "", /could not be read/);

    // A real PNG passes validation; storage is not configured here, so it fails there.
    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#f00" } }).png().toBuffer();
    const ok = await send(png, "image/png", "photo.png");
    assert.equal(ok.status, 500);
    assert.match(ok.body.error ?? "", /storage is not configured/);
  } finally {
    close();
  }
});

test("public posts are those published with a publish date not in the future", () => {
  const now = new Date("2026-12-15T00:00:00Z");
  assert.deepEqual(publiclyVisiblePostWhere(now), {
    status: "PUBLISHED",
    OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
  });
});

test("new passwords must be long, distinct and fit bcrypt's 72-byte limit", () => {
  const ok = (next: string) => newPasswordProblem(next, "old-password-1", "admin");
  assert.equal(ok("correct horse battery"), null);
  assert.match(ok("short1") ?? "", /at least 10/);
  assert.match(ok("old-password-1") ?? "", /different/);
  assert.match(ok("my-admin-password") ?? "", /username/);
  assert.match(ok(" padded-password") ?? "", /spaces/);
  assert.match(ok("aaaaaaaaaaaa") ?? "", /repetitive/);
  // 30 Vietnamese characters of 3 bytes each pass the length rule but not the byte limit.
  assert.match(ok("ệ".repeat(15) + "ố".repeat(15)) ?? "", /72 bytes/);
  assert.equal(ok("ệ".repeat(12) + "abcd"), null);
});
