import Link from "next/link";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import About from "@/components/About";
import Services from "@/components/Services";
import Journey from "@/components/Journey";
import CTA from "@/components/CTA";
import Footer from "@/components/Footer";
import Contact from "@/components/Contact";
import { metadataFor } from "@/lib/seo";
import { content } from "@/lib/content";

type ServiceItem = {
  id: number;
  title: string;
  description: string;
  icon?: string | null;
  order?: number;
  published?: boolean;
};

type JourneyItem = {
  id: number;
  title: string;
  subtitle?: string | null;
  description?: string | null;
  category?: string | null;
  order?: number;
  published?: boolean;
};

type SiteContent = {
  heroTitle: string;
  heroHighlight: string;
  heroSubtitle: string;
  heroPrimaryText: string;
  heroPrimaryLink: string;
  heroSecondaryText: string;
  heroSecondaryLink: string;
  aboutBadge: string;
  aboutTitle: string;
  aboutDescription: string[];
  aboutImageUrl: string;
  aboutJobTitle: string;
  ctaTitle: string;
  ctaSubtitle: string;
  ctaPrimaryText: string;
  ctaPrimaryLink: string;
  ctaSecondaryText: string;
  ctaSecondaryLink: string;
};

type SiteResponse = {
  content: SiteContent;
  services: ServiceItem[];
  journey: JourneyItem[];
};

const site = () => content<SiteResponse>("/site");
export async function generateMetadata() {
  const { content: copy } = await site();
  return metadataFor([copy?.heroTitle, copy?.heroHighlight, "| Nhan Ho"].join(" "), copy?.heroSubtitle || "Marketing automation and engineering", "/");
}

const Index = async () => {
  const [data, highlights] = await Promise.all([
    site(), content<{ data: { slug: string; title: string }[] }>("/posts?pageSize=3").catch(() => null)
  ]);
  const contentCopy = data.content;
  return (
    <div className="min-h-screen bg-background">
      
      <Header />
      <main className="portfolio">
        <Hero
          portrait={contentCopy?.aboutImageUrl}
          subtitle={contentCopy?.heroSubtitle}
        />
        <About
          primaryText={contentCopy?.heroPrimaryText}
          primaryLink={contentCopy?.heroPrimaryLink}
          secondaryText={contentCopy?.heroSecondaryText}
          secondaryLink={contentCopy?.heroSecondaryLink}
          badge={contentCopy?.aboutBadge}
          title={contentCopy?.aboutTitle}
          description={contentCopy?.aboutDescription}
          role={contentCopy?.aboutJobTitle}
        />
        <Services items={data?.services} />
        <Journey items={data?.journey} />
        {highlights && highlights.data.length > 0 && (
          <section className="notes">
            <span className="kicker">Insights</span>
            <h2>Field <em>notes.</em></h2>
            {highlights.data.map(post => (
              <Link key={post.slug} href={"/blog/" + post.slug}>{post.title}<span>↗</span></Link>
            ))}
            <Link href="/blog">Browse all articles →</Link>
          </section>
        )}
        <CTA
          title={contentCopy?.ctaTitle}
          subtitle={contentCopy?.ctaSubtitle}
          primaryText={contentCopy?.ctaPrimaryText}
          primaryLink={contentCopy?.ctaPrimaryLink}
          secondaryText={contentCopy?.ctaSecondaryText}
          secondaryLink={contentCopy?.ctaSecondaryLink}
        />
        <Contact />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
