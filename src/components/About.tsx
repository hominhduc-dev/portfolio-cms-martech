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
  title = "Where Marketing Meets Engineering",
  description = [
    "I'm Nhan Ho - a marketing operations specialist who taught herself software engineering. I bridge the gap between business strategy and technical execution.",
    "On this site, you'll learn how all parts of a company connect, from campaigns to backend workflows. I share my journey of moving from marketing into software engineering.",
    "My mission is to teach marketers and founders how to enter this technical side of the industry with clear guides, real examples, and services you can hire me for.",
  ],
  primaryText = "Let’s work together",
  primaryLink = "#contact",
  secondaryText = "Explore guides",
  secondaryLink = "/blog",
  photo,
  photoAlt = "",
  role = "Marketing Ops & Engineer",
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
