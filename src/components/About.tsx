import { portraitUrl } from "@/lib/portrait";
import { ArrowText, NorthEastArrow } from "./ArrowText";

type AboutProps = {
  badge?: string;
  title?: string;
  description?: string[];
  photo: string;
  photoAlt?: string;
  role?: string;
  primaryText?: string;
  primaryLink?: string;
  secondaryText?: string;
  secondaryLink?: string;
};

const About = ({
  badge = "About Me",
  title = "Where AI Automation Meets Marketing Ops",
  description = [
    "I'm Nhan Ho — an AI & n8n automation engineer who started in marketing operations and taught myself software engineering. Because I've run campaigns, CRMs, and revenue pipelines firsthand, I build automations that solve real operational bottlenecks.",
    "I design production n8n workflows, AI agent pipelines, and custom API integrations with proper error handling, clean data models, and self-hosted reliability—so systems keep working as your business grows.",
    "On this site, I share practical field notes on n8n, AI workflows, CRM architecture, and technical marketing ops—alongside the systems and services I build for clients.",
  ],
  primaryText = "Let’s work together",
  primaryLink = "#contact",
  secondaryText = "Explore guides",
  secondaryLink = "/blog",
  photo,
  photoAlt = "",
  role = "AI & n8n Automation Engineer",
}: AboutProps) => {
  return (
    <section id="about" className="py-12 sm:py-24 bg-gradient-subtle">
      <div className="container mx-auto max-w-6xl">
        <div className="grid gap-10 lg:gap-20 items-center md:grid-cols-2">
          <div className="about-copy">
            <span className="inline-block text-primary text-sm font-medium tracking-wider uppercase mb-4">
              {badge}
            </span>
            <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-semibold mb-6 leading-tight">
              {title}
            </h2>
            <div className="about-prose space-y-4 text-muted-foreground leading-relaxed">
              {description.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
            <nav className="profile-links" aria-label="Portfolio links">
              {primaryLink && (
                <a href={primaryLink}>
                  <ArrowText text={primaryText} /> <NorthEastArrow />
                </a>
              )}
              {secondaryLink && (
                <a href={secondaryLink}>
                  <ArrowText text={secondaryText} /> <NorthEastArrow />
                </a>
              )}
            </nav>
          </div>

          <figure className="system-figure">
            <div className="story-slot" aria-hidden="true" />
            <img
              className="about-photo"
              src={portraitUrl(photo)}
              alt={photoAlt}
              width={384}
              height={384}
              loading="lazy"
            />
            <figcaption>{role}</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
};

export default About;
