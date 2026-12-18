/**
 * Optional utility to sync the standardized AI & n8n Automation positioning
 * from src/lib/landing.ts into an existing PostgreSQL database.
 *
 * Safe by default (dry-run unless --apply is passed):
 *   npm run sync:positioning                         preview what would change
 *   npm run sync:positioning -- --apply              update landing copy + toolkit
 *   npm run sync:positioning -- --apply --cards      also replace Service & JourneyItem cards
 *   npm run sync:positioning -- --apply --keep-tools keep existing toolkit selection
 *
 * Always preserves uploaded images (aboutImageUrl, logoUrl, workflowUrl),
 * clientReviews, theme/accent colors, section order, and menu/footer links.
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import {
  defaultContent,
  defaultJourney,
  defaultServices,
  initialDesign,
  landingSchema,
  type Landing,
} from "../src/lib/landing";

const POSITIONING_FIELDS = [
  "discipline",
  "specialty",
  "caption",
  "servicesIntro",
  "journeyTitle",
  "journeyIntro",
  "contactIntro",
  "messageHint",
  "footerLine",
  "seoDescription",
  "heroTitle",
  "heroHighlight",
  "heroSubtitle",
  "aboutTitle",
  "aboutDescription",
  "aboutJobTitle",
  "ctaTitle",
  "ctaSubtitle",
] as const;

export function mergePositioningContent(
  existing: Record<string, unknown> | null | undefined,
): Landing["content"] {
  const base = { ...defaultContent, ...(existing ?? {}) } as Landing["content"];
  const next = { ...base };
  for (const key of POSITIONING_FIELDS) {
    (next as Record<string, unknown>)[key] = defaultContent[key];
  }
  return next;
}

export function mergePositioningDesign(
  existing: Partial<Landing["design"]> | null | undefined,
  options: { keepTools?: boolean } = {},
): Landing["design"] {
  const base: Landing["design"] = { ...initialDesign, ...(existing ?? {}) };
  return options.keepTools ? base : { ...base, tools: [...initialDesign.tools] };
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const apply = args.has("--apply");
  const replaceCards = args.has("--cards");
  const keepTools = args.has("--keep-tools");

  const prisma = new PrismaClient();
  try {
    const [copyRow, designRow, serviceCount, journeyCount] = await Promise.all([
      prisma.siteContent.findUnique({ where: { key: "landing" } }),
      prisma.siteContent.findUnique({ where: { key: "landing-design" } }),
      prisma.service.count(),
      prisma.journeyItem.count(),
    ]);

    const nextContent = mergePositioningContent(
      copyRow?.data as Record<string, unknown> | null | undefined,
    );
    const nextDesign = mergePositioningDesign(
      designRow?.data as Partial<Landing["design"]> | null | undefined,
      { keepTools },
    );

    const validated = landingSchema.safeParse({
      content: nextContent,
      design: nextDesign,
      services: defaultServices.map((s) => ({ ...s, published: true })),
      journey: defaultJourney.map((j) => ({ ...j, published: true })),
    });
    if (!validated.success) {
      throw new Error(
        "Merged landing payload failed validation: " +
          JSON.stringify(validated.error.flatten()),
      );
    }

    const willReplaceCards = replaceCards || (serviceCount === 0 && journeyCount === 0);

    console.log("Positioning sync preview:");
    console.log(`• Hero headline: ${nextContent.heroTitle} ${nextContent.heroHighlight}`);
    console.log(`• Disciplines:   ${nextContent.discipline} × ${nextContent.specialty}`);
    console.log(`• Caption:       ${nextContent.caption}`);
    console.log(`• Job title:     ${nextContent.aboutJobTitle}`);
    console.log(`• Toolkit:       ${nextDesign.tools.join(", ")}`);
    console.log(`• Reviews kept:  ${nextContent.clientReviews.length}`);
    console.log(
      `• Cards:         ${
        willReplaceCards
          ? `replace (${serviceCount} services → ${defaultServices.length}, ${journeyCount} journey → ${defaultJourney.length})`
          : `keep existing (${serviceCount} services, ${journeyCount} journey; pass --cards to replace)`
      }`,
    );

    if (!apply) {
      console.log("ℹ️  Dry run only — no changes written. Re-run with --apply to save.");
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.siteContent.upsert({
        where: { key: "landing" },
        create: { key: "landing", data: nextContent },
        update: { data: nextContent },
      });
      await tx.siteContent.upsert({
        where: { key: "landing-design" },
        create: { key: "landing-design", data: nextDesign },
        update: { data: nextDesign },
      });
      if (willReplaceCards) {
        await tx.service.deleteMany({});
        for (const [order, service] of defaultServices.entries()) {
          await tx.service.create({
            data: { ...service, order, published: true },
          });
        }
        await tx.journeyItem.deleteMany({});
        for (const [order, item] of defaultJourney.entries()) {
          await tx.journeyItem.create({
            data: { ...item, order, published: true },
          });
        }
      }
    });

    console.log("✅ Positioning synced to database.");
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1]?.endsWith("sync-positioning.ts")) {
  main().catch((err) => {
    console.error("❌ Positioning sync failed:", err);
    process.exit(1);
  });
}
