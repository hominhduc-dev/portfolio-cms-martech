import JsonLd from "@/components/JsonLd";
import { graph, metadataFor, ogImagePath, personSchema, profilePageSchema, socialProfiles, websiteSchema } from "@/lib/seo";
import { content } from "@/lib/content";
import { normalizeLanding, type Landing } from "@/lib/landing";
import LandingPage, { type Highlight } from "@/components/LandingPage";

const site = () => content<Landing>("/site");

export async function generateMetadata() {
  const { content: a } = await site();
  return metadataFor({
    title: [a.heroTitle, a.heroHighlight].join(" "),
    description: a.seoDescription || a.heroSubtitle,
    path: "/",
    image: ogImagePath.page("home"),
    imageAlt: a.brand,
    brand: a.brand,
  });
}

export default async function Index() {
  const [raw, highlights] = await Promise.all([
    site(),
    content<{ data: Highlight[] }>("/posts?pageSize=10&summary=1").catch(
      () => null,
    ),
  ]);
  const data = normalizeLanding(raw);
  const { content: a, design, services } = data;
  const schema = graph(
    websiteSchema({ name: a.brand, description: a.seoDescription || a.heroSubtitle }),
    personSchema({
      name: a.brand,
      jobTitle: a.aboutJobTitle,
      description: a.aboutDescription.join(" "),
      image: a.aboutImageUrl,
      sameAs: socialProfiles([...design.menu, ...design.footer]),
      knowsAbout: services.map((service) => service.title),
    }),
    profilePageSchema({ name: [a.heroTitle, a.heroHighlight].join(" ") }),
  );
  return (
    <>
      <JsonLd value={schema} />
      <LandingPage data={data} posts={highlights?.data ?? []} />
    </>
  );
}
