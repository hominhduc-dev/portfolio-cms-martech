import { portraitUrl } from "@/lib/portrait";

type AboutProps = {
  badge?: string;
  title?: string;
  description?: string[];
  photo: string;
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
  role = "Marketing Ops & Engineer",
}: AboutProps) => {
  return (
    <section
      id="about"
      className="py-16 sm:py-24 px-4 sm:px-6 bg-gradient-subtle"
    >
      <div className="container mx-auto max-w-6xl">
        <div className="grid gap-12 lg:gap-20 items-center md:grid-cols-2">
          <div>
            <span className="inline-block text-primary text-sm font-medium tracking-wider uppercase mb-4">
              {badge}
            </span>
            <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-semibold mb-6 leading-tight">
              {title}
            </h2>
            <div className="space-y-4 text-muted-foreground leading-relaxed">
              {description.map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
            <nav className="profile-links" aria-label="Portfolio links">
              {primaryLink && <a href={primaryLink}>{primaryText} ↗</a>}
              {secondaryLink && <a href={secondaryLink}>{secondaryText} ↗</a>}
            </nav>
          </div>

          <figure className="system-figure">
            <div className="story-slot" aria-hidden="true" />
            <img
              className="about-photo"
              src={portraitUrl(photo)}
              alt=""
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
