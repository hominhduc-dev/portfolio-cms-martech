import { metadataFor } from "@/lib/seo";
import { content } from "@/lib/content";
import { normalizeLanding, type Landing } from "@/lib/landing";
import LandingPage, { type Highlight } from "@/components/LandingPage";

const site = () => content<Landing>("/site");

export async function generateMetadata() {
  const { content: a } = await site();
  return metadataFor(
    [a.heroTitle, a.heroHighlight, "|", a.brand].join(" "),
    a.seoDescription || a.heroSubtitle,
    "/",
    a.aboutImageUrl,
  );
}

export default async function Index() {
  const [raw, highlights] = await Promise.all([
    site(),
    content<{ data: Highlight[] }>("/posts?pageSize=10&summary=1").catch(
      () => null,
    ),
  ]);
  return (
    <LandingPage data={normalizeLanding(raw)} posts={highlights?.data ?? []} />
  );
}
