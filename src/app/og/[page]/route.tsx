import { content } from "@/lib/content";
import type { Landing } from "@/lib/landing";
import { ogCard } from "@/lib/og";
import { PAGES, SITE_NAME } from "@/lib/seo";

const pages = ["home", "blog", "projects"] as const;
type Page = (typeof pages)[number];

export const revalidate = 3600;
export const dynamicParams = false;
export const generateStaticParams = () => pages.map((page) => ({ page }));

export async function GET(_request: Request, { params }: { params: Promise<{ page: string }> }) {
  const page = (await params).page as Page;
  if (!pages.includes(page)) return new Response("Not found", { status: 404 });
  // The site copy is optional here: a card with defaults beats a broken image.
  const site = await content<Landing>("/site").catch(() => null);
  const brand = site?.content.brand || SITE_NAME;
  if (page === "home") {
    const c = site?.content;
    return ogCard({
      brand,
      kicker: c ? `${c.discipline} × ${c.specialty}` : undefined,
      title: c ? `${c.heroTitle} ${c.heroHighlight}` : brand,
      meta: c?.caption,
    });
  }
  return ogCard({ brand, kicker: PAGES[page].kicker, title: PAGES[page].title });
}
