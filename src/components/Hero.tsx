import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

const Hero = () => {
  return (
    <section className="min-h-screen flex items-center justify-center pt-20 pb-12 px-6">
      <div className="container mx-auto max-w-4xl text-center">
        <div className="opacity-0 animate-fade-up">
          <span className="inline-block px-4 py-1.5 mb-6 text-xs font-medium tracking-wider uppercase text-primary border border-primary/30 rounded-full">
            Marketing Operations & Engineering
          </span>
        </div>
        
        <h1 className="opacity-0 animate-fade-up animate-delay-100 font-display text-4xl md:text-6xl lg:text-7xl font-semibold leading-tight mb-6">
          Build Systems That{" "}
          <span className="text-gradient">Scale Your Business</span>
        </h1>
        
        <p className="opacity-0 animate-fade-up animate-delay-200 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
          I help online businesses build stable systems around email marketing, CRM, and n8n automation — so they can grow without breaking.
        </p>
        
        <div className="opacity-0 animate-fade-up animate-delay-300 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button variant="hero" size="xl">
            Let's Work Together
            <ArrowRight className="ml-2 h-5 w-5" />
          </Button>
          <Button variant="heroOutline" size="xl">
            Explore Guides
          </Button>
        </div>

        <div className="opacity-0 animate-fade-up animate-delay-400 mt-16 pt-16 border-t border-border/30">
          <p className="text-sm text-muted-foreground mb-6">Trusted by founders & marketing teams worldwide</p>
          <div className="flex items-center justify-center gap-8 flex-wrap">
            <div className="text-muted-foreground/60 font-display text-lg">ActiveCampaign</div>
            <div className="text-muted-foreground/60 font-display text-lg">HubSpot</div>
            <div className="text-muted-foreground/60 font-display text-lg">Mailchimp</div>
            <div className="text-muted-foreground/60 font-display text-lg">n8n</div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;
