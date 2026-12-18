import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

type CTAProps = {
  title?: string;
  subtitle?: string;
  primaryText?: string;
  primaryLink?: string;
  secondaryText?: string;
  secondaryLink?: string;
};

const CTA = ({
  title = "Ready to Automate What Slows You Down?",
  subtitle = "Tell me about the manual workflow, AI use case, or CRM bottleneck you want to solve—and let's design a system that lasts.",
  primaryText = "Get in Touch",
  primaryLink = "/#contact",
  secondaryText = "Read the Guides",
  secondaryLink = "/blog",
}: CTAProps) => {
  return (
    <section className="py-12 sm:py-24">
      <div className="container mx-auto max-w-6xl">
        <div className="relative p-6 sm:p-12 md:p-16 rounded-3xl campaign border border-border overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-primary/10" />
          <div className="campaign-orb absolute top-0 right-0 w-96 h-96 bg-primary/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />

        <div className="relative text-center">
            <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-semibold mb-4">
              {title}
            </h2>
            <p className="text-muted-foreground text-base sm:text-lg max-w-2xl mx-auto mb-7 sm:mb-8">
              {subtitle}
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4">
              {primaryLink && <Button asChild variant="hero" size="xl" className="w-full sm:w-auto">
                <a href={primaryLink}>
                  {primaryText}
                  <ArrowRight className="ml-2 h-5 w-5" />
                </a>
              </Button>}
              {secondaryLink && <Button asChild variant="heroOutline" size="xl" className="w-full sm:w-auto">
                <a href={secondaryLink}>{secondaryText}</a>
              </Button>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default CTA;
