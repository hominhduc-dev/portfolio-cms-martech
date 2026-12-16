import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomBytes, createHash } from "node:crypto";
import express from "express";
import bcrypt from "bcryptjs";
import helmet from "helmet";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const url = process.env.OAUTH_TEST_DATABASE_URL;
const secret = randomBytes(32).toString("base64url");
const digest = (s: string) => createHash("sha256").update(s).digest("hex");

test("OAuth metadata and static client validation without a database", async () => {
  process.env.DATABASE_URL = url || "postgresql://localhost:1/unused";
  process.env.JWT_SECRET = "local-oauth-test-only";
  const { oauthConfig } = await import("../server/src/oauth.ts");
  assert.equal(oauthConfig({}), null);
  const options = {
    MCP_OAUTH_ISSUER: "https://api.example.org",
    MCP_OAUTH_SECRET_SHA256: digest(secret),
  };
  const c = oauthConfig(options)!;
  assert.equal(c.resource, "https://api.example.org/mcp");
  assert.equal(c.publish, false);
  assert.throws(() =>
    oauthConfig({
      ...options,
      MCP_OAUTH_REDIRECT_URI: "https://example.com/callback",
    }),
  );
  assert.throws(() =>
    oauthConfig({ ...options, MCP_OAUTH_ISSUER: "http://example.org" }),
  );
});

test(
  "ChatGPT authorization, scoped MCP, expiry, rotation and revocation",
  { skip: !url && "set OAUTH_TEST_DATABASE_URL to an isolated local database" },
  async (t) => {
    assert.ok(["localhost", "127.0.0.1"].includes(new URL(url!).hostname));
    process.env.DATABASE_URL = url!;
    process.env.JWT_SECRET = "local-oauth-test-only";
    const { oauthConfig, oauthRouter } = await import("../server/src/oauth.ts");
    const { mcpRouter } = await import("../server/src/mcp.ts");
    const { default: authRouter } =
      await import("../server/src/routes/auth.ts");
    const { prisma } = await import("../server/src/db.ts");
    const app = express();
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const addr = server.address();
    assert.ok(addr && typeof addr !== "string");
    const issuer = "http://127.0.0.1:" + addr.port;
    const cfg = {
      MCP_OAUTH_ISSUER: issuer,
      MCP_OAUTH_SECRET_SHA256: digest(secret),
      MCP_OAUTH_ALLOW_PUBLISH: "true",
    };
    const c = oauthConfig(cfg)!;
    app.use(helmet(), oauthRouter(c));
    app.use("/mcp", mcpRouter(cfg));
    app.use("/api/auth", express.json(), authRouter);
    const username = "oauth-" + randomBytes(10).toString("hex");
    const password = randomBytes(24).toString("hex");
    const admin = await prisma.adminUser.create({
      data: { username, passwordHash: await bcrypt.hash(password, 4) },
    });
    t.after(async () => {
      server.close();
      await prisma.adminUser.delete({ where: { id: admin.id } });
      await prisma.$disconnect();
    });
    const unauth = await fetch(c.resource, { method: "POST" });
    assert.equal(unauth.status, 401);
    assert.match(unauth.headers.get("www-authenticate")!, /resource_metadata/);
    assert.equal(
      (
        await (
          await fetch(issuer + "/.well-known/oauth-protected-resource/mcp")
        ).json()
      ).resource,
      c.resource,
    );
    assert.equal(
      (
        await (
          await fetch(issuer + "/.well-known/oauth-authorization-server")
        ).json()
      ).issuer,
      issuer,
    );
    const verifier = randomBytes(32).toString("base64url");
    const params = new URLSearchParams({
      response_type: "code",
      client_id: c.clientId,
      redirect_uri: c.redirect,
      resource: c.resource,
      scope: "blog offline_access",
      state: "xyz",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
      code_challenge_method: "S256",
    });
    const authorize = issuer + "/oauth/authorize?" + params;
    assert.equal((await fetch(authorize.replace("S256", "plain"))).status, 400);
    assert.equal(
      (await fetch(authorize + "&redirect_uri=https://example.org")).status,
      400,
    );
    async function sign(access: string, decision = "allow") {
      const page = await fetch(authorize);
      const csrf = (await page.text()).match(/name="csrf" value="([^"]+)"/)![1];
      const cookie = page.headers.get("set-cookie")!.split(";")[0];
      const body = new URLSearchParams({
        csrf,
        username,
        password,
        access,
        decision,
      });
      const post = (origin: string) =>
        fetch(authorize, {
          method: "POST",
          headers: { origin, cookie },
          body,
          redirect: "manual",
        });
      assert.equal((await post("https://other.example")).status, 403);
      const res = await post(issuer);
      assert.equal(res.status, 303);
      const dest = new URL(res.headers.get("location")!);
      assert.equal(dest.searchParams.get("iss"), issuer);
      assert.equal(dest.searchParams.get("state"), "xyz");
      return dest.searchParams;
    }
    assert.equal((await sign("draft", "deny")).get("error"), "access_denied");
    {
      // A wrong password re-renders the consent page as HTML with a fresh CSRF pair.
      const page = await fetch(authorize);
      const csrf = (await page.text()).match(/name="csrf" value="([^"]+)"/)![1];
      const cookie = page.headers.get("set-cookie")!.split(";")[0];
      const failed = await fetch(authorize, {
        method: "POST",
        headers: { origin: issuer, cookie },
        body: new URLSearchParams({
          csrf,
          username: username + '"<x>',
          password: "wrong",
          access: "draft",
          decision: "allow",
        }),
        redirect: "manual",
      });
      assert.equal(failed.status, 401);
      assert.match(failed.headers.get("content-type")!, /text\/html/);
      const html = await failed.text();
      assert.match(html, /role="alert">Invalid username or password</);
      assert.match(html, /value="oauth-[0-9a-f]+&quot;&lt;x&gt;"/);
      const retry = {
        csrf: html.match(/name="csrf" value="([^"]+)"/)![1],
        cookie: failed.headers.get("set-cookie")!.split(";")[0],
      };
      assert.notEqual(retry.cookie, cookie);
      const ok = await fetch(authorize, {
        method: "POST",
        headers: { origin: issuer, cookie: retry.cookie },
        body: new URLSearchParams({
          csrf: retry.csrf,
          username,
          password,
          access: "draft",
          decision: "deny",
        }),
        redirect: "manual",
      });
      assert.equal(ok.status, 303);
    }
    const exchange = (
      fields: Record<string, string>,
      key = secret,
      path = "token",
    ) =>
      fetch(issuer + "/oauth/" + path, {
        method: "POST",
        headers: {
          authorization:
            "Basic " + Buffer.from(c.clientId + ":" + key).toString("base64"),
        },
        body: new URLSearchParams({ resource: c.resource, ...fields }),
      });
    const grant = async (access: string) => ({
      grant_type: "authorization_code",
      code: (await sign(access)).get("code")!,
      redirect_uri: c.redirect,
      code_verifier: verifier,
    });
    const check = async (token: string, publish: boolean) => {
      const client = new Client({ name: "test", version: "1" });
      await client.connect(
        new StreamableHTTPClientTransport(new URL(c.resource), {
          requestInit: { headers: { Authorization: "Bearer " + token } },
        }),
      );
      const names = (await client.listTools()).tools.map((tool) => tool.name);
      assert.ok(
        names.includes("create_draft") && names.includes("upload_image") &&
          names.includes("update_post_hero_image"),
      );
      assert.equal(names.includes("publish_post"), publish);
      await client.close();
    };
    const rejected = async (token: string) =>
      assert.equal(
        (
          await fetch(c.resource, {
            method: "POST",
            headers: { Authorization: "Bearer " + token },
          })
        ).status,
        401,
      );
    const draft = await grant("draft");
    assert.equal((await exchange(draft, "invalid")).status, 401);
    assert.equal(
      (await exchange({ ...draft, code_verifier: "a".repeat(43) })).status,
      400,
    );
    assert.equal(
      (await exchange({ ...draft, resource: issuer + "/other" })).status,
      400,
    );
    const first = await (await exchange(draft)).json();
    await check(first.access_token, false);
    assert.equal((await exchange(draft)).status, 400);
    await rejected(first.access_token);
    const expired = await grant("draft");
    await prisma.oAuthGrant.update({
      where: { codeHash: digest(expired.code) },
      data: { expiresAt: new Date(0) },
    });
    assert.equal((await exchange(expired)).status, 400);
    const pub = await (await exchange(await grant("publish"))).json();
    await check(pub.access_token, true);
    const refresh = {
      grant_type: "refresh_token",
      refresh_token: pub.refresh_token,
    };
    const rotated = await (await exchange(refresh)).json();
    await rejected(pub.access_token);
    await check(rotated.access_token, true);
    assert.equal((await exchange(refresh)).status, 400);
    await rejected(rotated.access_token);
    const other = await (await exchange(await grant("draft"))).json();
    assert.equal(
      (await exchange({ token: other.refresh_token }, secret, "revoke")).status,
      200,
    );
    await rejected(other.access_token);
    const last = await (await exchange(await grant("draft"))).json();
    const login = await fetch(issuer + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password }),
    });
    const revoke = await fetch(issuer + "/api/auth/revoke-chatgpt", {
      method: "POST",
      headers: {
        cookie: login.headers.get("set-cookie")!.split(";")[0],
        "x-requested-with": "fetch",
      },
    });
    assert.equal(revoke.status, 200);
    await rejected(last.access_token);
  },
);
