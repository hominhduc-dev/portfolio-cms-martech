import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { once } from "node:events";
import { landingSchema, normalizeLanding } from "../src/lib/landing.ts";
import {
  mergePositioningContent,
  mergePositioningDesign,
} from "../prisma/sync-positioning.ts";

test("legacy cards are editable, but an intentionally empty section stays empty", () => {
  const legacy = normalizeLanding({ services: [], journey: [] });
  assert.equal(legacy.services.length, 4);
  assert.equal(legacy.journey.length, 4);
  assert.equal(
    normalizeLanding({ ...legacy, services: [] }).services.length,
    0,
  );
  assert.equal(normalizeLanding({ ...legacy, journey: [] }).journey.length, 0);
});

test("default theme supports legacy settings and device preferences", () => {
  const data = normalizeLanding({});
  assert.equal(data.design.defaultTheme, "light");
  const parse = (defaultTheme: unknown) => landingSchema.safeParse({
    ...data, design: { ...data.design, defaultTheme },
  });
  assert.equal(parse(undefined).data?.design.defaultTheme, "light");
  assert.equal(parse("system").data?.design.defaultTheme, "system");
  assert.equal(parse("other").success, false);
});

test("validate section order, links and colors", () => {
  const data = normalizeLanding({});
  assert.ok(landingSchema.safeParse(data).success);
  for (const href of [
    "javascript:alert(1)",
    "//example.org",
    "data:text/html,hello",
  ]) {
    assert.equal(
      landingSchema.safeParse({
        ...data,
        content: { ...data.content, experienceLink: href },
      }).success,
      false,
    );
  }
  for (const patch of [
    { order: ["hero", "hero", ...data.design.order.slice(2)] },
    { hidden: data.design.order },
    { light: "red" },
    { speed: 0 },
  ]) {
    assert.equal(
      landingSchema.safeParse({ ...data, design: { ...data.design, ...patch } })
        .success,
      false,
    );
  }
});

test("studio routes publish in a single transaction and reject a stale revision", async (t) => {
  // Never connect to an application database in this test.
  process.env.DATABASE_URL = "postgresql://localhost:1/unused";
  const { prisma } = await import("../server/src/db.ts");
  const { siteAdminRouter } = await import("../server/src/routes/site.ts");
  let records = new Map();
  const table = () => {
    let rows: any[] = [];
    return {
      findMany: async () => rows,
      create: async ({ data }: any) =>
        rows.push({ ...data, id: rows.length + 1 }),
      update: async ({ where, data }: any) =>
        Object.assign(
          rows.find((r) => r.id === where.id),
          data,
        ),
      deleteMany: async ({ where }: any) => {
        rows = rows.filter((r) => !where.id.in.includes(r.id));
      },
    };
  };
  const tx = {
    siteContent: {
      findUnique: async ({ where }: any) => records.get(where.key) ?? null,
      upsert: async ({ create }: any) => records.set(create.key, create),
    },
    service: table(),
    journeyItem: table(),
  };
  t.mock.method(prisma, "$transaction", async (fn: any) => fn(tx));
  const app = express();
  app.use(express.json(), siteAdminRouter);
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const url = "http://127.0.0.1:" + address.port + "/studio";
  const get = async () => (await fetch(url)).json();
  const put = (payload: unknown) =>
    fetch(url, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
  const first = await get();
  const data = { ...normalizeLanding(first), revision: first.revision };
  data.content.firstName = "Example";
  data.design.defaultTheme = "dark";
  data.design.order.reverse();
  data.design.hidden.push("about");
  assert.equal((await put({ ...data, services: null })).status, 400);
  assert.equal((await put(data)).status, 200);
  const after = await get();
  assert.equal(after.design.defaultTheme, "dark");
  assert.equal(after.content.firstName, "Example");
  assert.deepEqual(after.design.order, data.design.order);
  assert.equal(after.services.length, 4);
  assert.equal((await put(data)).status, 409);
  after.services = [];
  after.journey[0].published = false;
  assert.equal((await put(after)).status, 200);
  assert.equal((await get()).services.length, 0);
  assert.equal((await get()).journey[0].published, false);
});

test("positioning sync updates niche copy while preserving custom assets, reviews, and links", () => {
  const customReview = {
    name: "Client A",
    quote: "Great work",
    url: "https://www.upwork.com/freelancers/~example",
  };
  const content = mergePositioningContent({
    brand: "Nhan Ho",
    discipline: "Marketing",
    specialty: "Technology",
    aboutImageUrl: "https://cdn.example.com/portrait.webp",
    logoUrl: "https://cdn.example.com/logo.webp",
    clientReviews: [customReview],
  });
  assert.equal(content.discipline, "n8n");
  assert.equal(content.specialty, "AI Automation");
  assert.equal(content.aboutJobTitle, "AI & n8n Automation Engineer");
  assert.equal(content.aboutImageUrl, "https://cdn.example.com/portrait.webp");
  assert.equal(content.logoUrl, "https://cdn.example.com/logo.webp");
  assert.deepEqual(content.clientReviews, [customReview]);

  const design = mergePositioningDesign({
    defaultTheme: "dark",
    light: "#112233",
    footer: [{ label: "LinkedIn", href: "https://www.linkedin.com/in/nhanho" }],
    tools: ["n8n", "React"],
  });
  assert.equal(design.defaultTheme, "dark");
  assert.equal(design.light, "#112233");
  assert.deepEqual(design.footer, [{ label: "LinkedIn", href: "https://www.linkedin.com/in/nhanho" }]);
  assert.ok(design.tools.includes("Claude"));

  const keptTools = mergePositioningDesign({ tools: ["n8n", "React"] }, { keepTools: true });
  assert.deepEqual(keptTools.tools, ["n8n", "React"]);

  assert.ok(
    landingSchema.safeParse({
      ...normalizeLanding({}),
      content,
      design,
    }).success,
  );
});
