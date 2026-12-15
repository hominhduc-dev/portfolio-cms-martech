import { NextResponse } from "next/server";
import { z } from "zod";
import { revalidateTargets, verifyAdminAuth } from "@/lib/server-api";

const revalidateSchema = z.object({
  targets: z.array(z.enum(["home", "blog", "projects", "sitemap"])).min(1),
  slug: z.string().optional(),
  // Several posts at once (bulk actions, tag renames) or old + new slug.
  slugs: z.array(z.string()).max(200).optional(),
});

export async function POST(request: Request) {
  const auth = await verifyAdminAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ error: "Unauthorized" }, { status: auth.status });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = revalidateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid revalidate targets" }, { status: 400 });
  }

  const slugs = [...(parsed.data.slugs ?? []), ...(parsed.data.slug ? [parsed.data.slug] : [])];
  revalidateTargets(parsed.data.targets, slugs);
  return NextResponse.json({
    revalidated: true,
    targets: parsed.data.targets,
  });
}
