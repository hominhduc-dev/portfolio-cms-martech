import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import express, { type Request, type Response } from "express";
import { prisma } from "./db.ts";
import { parseCookies } from "./auth.ts";
import { checkAdminLogin } from "./routes/auth.ts";

const random = () => randomBytes(32).toString("base64url");
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const equal = (a: string, b: string) =>
  timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));
const callback = "https://chatgpt.com/connector_platform_oauth_redirect";
const scopes = ["blog", "offline_access"];
const lifetime = 900;

export function oauthConfig(env: NodeJS.ProcessEnv) {
  const issuer = env.MCP_OAUTH_ISSUER?.replace(/\/$/, "");
  if (!issuer) return null;
  const url = new URL(issuer);
  const secret = env.MCP_OAUTH_SECRET_SHA256 || "";
  const redirect = env.MCP_OAUTH_REDIRECT_URI || callback;
  if (
    url.origin !== issuer ||
    (url.protocol !== "https:" &&
      !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(issuer)) ||
    !/^[a-f0-9]{64}$/.test(secret) ||
    (redirect !== callback &&
      !/^https:\/\/chatgpt\.com\/connector\/oauth\/[a-zA-Z0-9_-]+$/.test(
        redirect,
      ))
  )
    throw new Error("Invalid MCP OAuth issuer, secret digest or callback");
  return {
    issuer,
    secret,
    redirect,
    clientId: "jenny-chatgpt",
    resource: issuer + "/mcp",
    publish: env.MCP_OAUTH_ALLOW_PUBLISH === "true",
  };
}
type Config = NonNullable<ReturnType<typeof oauthConfig>>;

export async function oauthAccess(config: Config, token: string, db = prisma) {
  const grant = await db.oAuthGrant.findUnique({
    where: { accessHash: hash(token) },
    include: { admin: { select: { tokenVersion: true } } },
  });
  if (
    !grant ||
    !grant.accessUntil ||
    grant.accessUntil <= new Date() ||
    grant.expiresAt <= new Date() ||
    grant.clientId !== config.clientId ||
    grant.resource !== config.resource ||
    grant.version !== grant.admin.tokenVersion
  )
    return null;
  return grant.access === "publish" && config.publish ? "publish" : "draft";
}

function clientAuth(req: Request, c: Config) {
  let id = req.body?.client_id,
    secret = req.body?.client_secret;
  const auth = req.get("authorization");
  if (auth) {
    if (
      !auth.startsWith("Basic ") ||
      secret !== undefined ||
      (id !== undefined && id !== c.clientId)
    )
      return false;
    const pair = Buffer.from(auth.slice(6), "base64").toString();
    const sep = pair.indexOf(":");
    if (sep < 0) return false;
    id = pair.slice(0, sep);
    secret = pair.slice(sep + 1);
  }
  return (
    id === c.clientId &&
    typeof secret === "string" &&
    timingSafeEqual(
      Buffer.from(hash(secret), "hex"),
      Buffer.from(c.secret, "hex"),
    )
  );
}

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!,
  );

type ConsentState = { error?: string; username?: string; access?: string };

function consent(c: Config, csrf: string, state: ConsentState = {}) {
  const publish = c.publish && state.access === "publish";
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Connect ChatGPT · Nhan Ho</title>
  <style>body{font:16px/1.55 system-ui;margin:8vh auto;padding:0 22px;max-width:440px;color:#eee;background:#100f0e}h1{letter-spacing:-.04em}small{color:#ffbd70}input:not([type=radio]),button{box-sizing:border-box;padding:12px;border-radius:9px;border:1px solid #685444;background:#211e1a;color:inherit;font:inherit;width:100%}label,button{display:block;margin-top:14px}button{cursor:pointer}button[value=allow]{background:#ffbd70;color:#221607;font-weight:600}[role=alert]{padding:10px 12px;border-radius:9px;border:1px solid #a4483b;background:#3a1915;color:#ffd5cc}</style>
  <main><small>NHAN HO / CONTENT STUDIO</small><h1>Connect ChatGPT</h1>
  <p>Sign in with your admin account to allow ongoing access to all posts, projects and media, including private drafts. Uploaded images are immediately public.</p>
  ${state.error ? `<p role="alert">${escapeHtml(state.error)}</p>` : ""}
  <form method="post"><input type="hidden" name="csrf" value="${csrf}">
  <label>Username<input name="username" autocomplete="username" required maxlength="100" value="${escapeHtml(state.username ?? "")}"${state.username ? "" : " autofocus"}></label>
  <label>Password<input name="password" type="password" autocomplete="current-password" required maxlength="200"${state.username ? " autofocus" : ""}></label>
  <label><input type="radio" name="access" value="draft"${publish ? "" : " checked"}> Drafts — edit drafts and hidden projects, upload images.</label>
  ${c.publish ? `<label><input type="radio" name="access" value="publish"${publish ? " checked" : ""}> Publish — also publish posts, manage live projects and edit media metadata without further server approval.</label>` : ""}
  <p>Revoke access at any time in Account.</p>
  <button name="decision" value="allow">Allow access</button>
  <button name="decision" value="deny" formnovalidate>Cancel</button></form></main></html>`;
}

export function oauthRouter(c: Config) {
  const router = express.Router();
  const { issuer, resource, clientId, redirect } = c;
  const form = express.urlencoded({
    extended: false,
    limit: "12kb",
    parameterLimit: 20,
  });
  router.get(
    [
      "/.well-known/oauth-protected-resource/mcp",
      "/.well-known/oauth-protected-resource",
    ],
    (_, res) => {
      res.json({
        resource,
        authorization_servers: [issuer],
        scopes_supported: scopes,
        bearer_methods_supported: ["header"],
      });
    },
  );
  router.get("/.well-known/oauth-authorization-server", (_, res) => {
    res.json({
      issuer,
      authorization_endpoint: issuer + "/oauth/authorize",
      token_endpoint: issuer + "/oauth/token",
      revocation_endpoint: issuer + "/oauth/revoke",
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      scopes_supported: scopes,
      authorization_response_iss_parameter_supported: true,
      token_endpoint_auth_methods_supported: [
        "client_secret_basic",
        "client_secret_post",
      ],
    });
  });
  router.use("/oauth", (_, res, next) => {
    res.set({
      "Cache-Control": "no-store",
      "Referrer-Policy": "same-origin",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; form-action 'self' https://chatgpt.com; base-uri 'none'; frame-ancestors 'none'",
    });
    next();
  });
  router.route("/oauth/authorize").get(authorize).post(form, authorize);
  async function authorize(req: Request, res: Response) {
    const q = req.query;
    const challenge = q.code_challenge;
    if (
      q.client_id !== clientId ||
      q.redirect_uri !== redirect ||
      q.response_type !== "code" ||
      q.code_challenge_method !== "S256" ||
      typeof challenge !== "string" ||
      !/^[\w-]{43}$/.test(challenge) ||
      (q.resource !== undefined && q.resource !== resource) ||
      typeof q.state !== "string" ||
      !q.state ||
      q.state.length > 2048
    )
      return res.status(400).json({ error: "invalid_request" });
    const scope = q.scope ?? "blog";
    if (
      typeof scope !== "string" ||
      !scope.split(" ").includes("blog") ||
      !scope.split(" ").every((s) => scopes.includes(s))
    )
      return res.status(400).json({ error: "invalid_scope" });
    const secure = issuer.startsWith("https:");
    const cookie = secure ? "__Host-jenny_consent" : "jenny_consent";
    const proof = (nonce: string) =>
      createHmac("sha256", nonce).update(req.originalUrl).digest("hex");
    // Each render gets a fresh nonce, so a failed sign-in cannot replay the old form.
    const render = (status: number, state?: ConsentState) => {
      const nonce = random();
      res.cookie(cookie, nonce, {
        httpOnly: true,
        sameSite: "lax",
        secure,
        path: "/",
        maxAge: 600000,
      });
      return res.status(status).type("html").send(consent(c, proof(nonce), state));
    };
    if (req.method === "GET") return render(200);
    const nonce = parseCookies(req.headers.cookie)[cookie];
    if (
      req.get("origin") !== issuer ||
      !nonce ||
      typeof req.body?.csrf !== "string" ||
      !equal(req.body.csrf, proof(nonce))
    )
      return res.sendStatus(403);
    const destination = new URL(redirect);
    destination.searchParams.set("state", q.state);
    destination.searchParams.set("iss", issuer);
    if (req.body.decision === "deny")
      destination.searchParams.set("error", "access_denied");
    else {
      const access = req.body.access;
      if (
        req.body.decision !== "allow" ||
        !(access === "draft" || (access === "publish" && c.publish))
      )
        return res.sendStatus(400);
      const login = await checkAdminLogin(req);
      if (!login.user) {
        if (login.retryAfter) res.set("Retry-After", String(login.retryAfter));
        return render(login.status ?? 400, {
          error: login.error,
          username:
            typeof req.body.username === "string"
              ? req.body.username.slice(0, 100)
              : undefined,
          access,
        });
      }
      const admin = login.user;
      const code = random();
      await prisma.oAuthGrant.deleteMany({
        where: { expiresAt: { lte: new Date() } },
      });
      await prisma.oAuthGrant.create({
        data: {
          adminId: admin.id,
          version: admin.tokenVersion,
          clientId,
          resource,
          redirectUri: redirect,
          challenge,
          scope,
          access,
          codeHash: hash(code),
          expiresAt: new Date(Date.now() + 120000),
        },
      });
      destination.searchParams.set("code", code);
    }
    res.clearCookie(cookie, {
      path: "/",
      secure,
      httpOnly: true,
      sameSite: "lax",
    });
    return res.redirect(303, destination.href);
  }

  router.post(["/oauth/token", "/oauth/revoke"], form, async (req, res) => {
    if (!req.is("application/x-www-form-urlencoded") || !clientAuth(req, c))
      return res
        .set("WWW-Authenticate", 'Basic realm="Jenny Blog"')
        .status(401)
        .json({ error: "invalid_client" });
    const b = req.body;
    if (req.path === "/oauth/revoke") {
      if (typeof b.token !== "string")
        return res.status(400).json({ error: "invalid_request" });
      const digest = hash(b.token);
      await prisma.oAuthGrant.deleteMany({
        where: {
          clientId,
          resource,
          OR: [{ accessHash: digest }, { refreshHash: digest }],
        },
      });
      return res.sendStatus(200);
    }
    const refresh = b.grant_type === "refresh_token";
    if (!refresh && b.grant_type !== "authorization_code")
      return res.status(400).json({ error: "unsupported_grant_type" });
    const invalid = () => res.status(400).json({ error: "invalid_grant" });
    const key = refresh ? b.refresh_token : b.code;
    if (
      typeof key !== "string" ||
      !/^[\w-]{43}$/.test(key) ||
      (b.resource !== undefined && b.resource !== resource)
    )
      return invalid();
    const digest = hash(key);
    const match = refresh ? { refreshHash: digest } : { codeHash: digest };
    const grant = await prisma.oAuthGrant.findUnique({
      where: match,
      include: { admin: { select: { tokenVersion: true } } },
    });
    if (!grant) {
      if (refresh)
        await prisma.oAuthGrant.deleteMany({
          where: { clientId, resource, spent: { has: digest } },
        });
      return invalid();
    }
    if (
      grant.clientId !== clientId ||
      grant.resource !== resource ||
      grant.version !== grant.admin.tokenVersion ||
      grant.expiresAt <= new Date()
    )
      return invalid();
    if (
      !refresh &&
      (b.redirect_uri !== grant.redirectUri ||
        grant.redirectUri !== redirect ||
        typeof b.code_verifier !== "string" ||
        !/^[A-Za-z0-9._~-]{43,128}$/.test(b.code_verifier) ||
        !equal(
          createHash("sha256").update(b.code_verifier).digest("base64url"),
          grant.challenge,
        ))
    )
      return invalid();
    if (b.scope !== undefined && b.scope !== grant.scope)
      return res.status(400).json({ error: "invalid_scope" });
    const access = random(),
      next = random();
    // Compare-and-swap makes a code or refresh token single-use even across processes.
    const updated = await prisma.oAuthGrant.updateMany({
      where: {
        id: grant.id,
        ...match,
        ...(!refresh && { accessHash: null }),
        expiresAt: { gt: new Date() },
      },
      data: {
        accessHash: hash(access),
        accessUntil: new Date(Date.now() + lifetime * 1000),
        refreshHash: hash(next),
        ...(refresh
          ? { spent: { push: digest } }
          : { expiresAt: new Date(Date.now() + 30 * 86400000) }),
      },
    });
    if (!updated.count) {
      await prisma.oAuthGrant.deleteMany({ where: { id: grant.id } });
      return invalid();
    }
    return res.json({
      access_token: access,
      token_type: "Bearer",
      expires_in: lifetime,
      refresh_token: next,
      scope: grant.scope,
    });
  });
  return router;
}
