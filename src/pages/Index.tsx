import Header from "@/components/Header";
import Hero from "@/components/Hero";
import About from "@/components/About";
import Services from "@/components/Services";
import Journey from "@/components/Journey";
import CTA from "@/components/CTA";
import Footer from "@/components/Footer";
import Contact from "@/components/Contact";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import Seo from "@/components/Seo";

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

const Index = () => {
  const { data } = useQuery<SiteResponse>({
    queryKey: ["site"],
    queryFn: () => apiFetch<SiteResponse>("/site"),
  });

  const content = data?.content;
  const heroTitle = [content?.heroTitle, content?.heroHighlight].filter(Boolean).join(" ");
  const description =
    content?.heroSubtitle ||
    content?.aboutDescription?.join(" ") ||
    "Build stable systems around email marketing, CRM, and automation.";

  return (
    <div className="min-h-screen bg-background">
      <Seo
        title={heroTitle || "Nhan Ho | Marketing Operations & Software Engineering"}
        description={description}
        canonicalPath="/"
      />
      <Header />
      <main>
        <Hero
          title={content?.heroTitle}
          highlight={content?.heroHighlight}
          subtitle={content?.heroSubtitle}
          primaryText={content?.heroPrimaryText}
          primaryLink={content?.heroPrimaryLink}
          secondaryText={content?.heroSecondaryText}
          secondaryLink={content?.heroSecondaryLink}
        />
        <About
          badge={content?.aboutBadge}
          title={content?.aboutTitle}
          description={content?.aboutDescription}
          imageUrl={content?.aboutImageUrl}
          jobTitle={content?.aboutJobTitle}
          name="Nhan Ho"
        />
        <Services items={data?.services} />
        <Journey items={data?.journey} />
        <CTA
          title={content?.ctaTitle}
          subtitle={content?.ctaSubtitle}
          primaryText={content?.ctaPrimaryText}
          primaryLink={content?.ctaPrimaryLink}
          secondaryText={content?.ctaSecondaryText}
          secondaryLink={content?.ctaSecondaryLink}
        />
        <Contact />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
