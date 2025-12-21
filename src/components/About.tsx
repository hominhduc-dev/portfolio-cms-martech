type AboutProps = {
  badge?: string;
  title?: string;
  description?: string[];
  imageUrl?: string;
  jobTitle?: string;
  name?: string;
};

const About = ({
  badge = "About Me",
  title = "Where Marketing Meets Engineering",
  description = [
    "I'm Nhan Ho - a marketing operations specialist who taught himself software engineering. I bridge the gap between business strategy and technical execution.",
    "On this site, you'll learn how all parts of a company connect, from campaigns to backend workflows. I share my journey of moving from marketing into software engineering.",
    "My mission is to teach marketers and founders how to enter this technical side of the industry with clear guides, real examples, and services you can hire me for.",
  ],
  imageUrl = "/profile_image.jpg",
  jobTitle = "Marketing Ops & Engineer",
  name = "Nhan Ho",
}: AboutProps) => {
  return (
    <section id="about" className="py-16 sm:py-24 px-4 sm:px-6 bg-gradient-subtle">
      <div className="container mx-auto max-w-6xl">
        <div className="grid md:grid-cols-2 gap-12 lg:gap-20 items-center">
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
          </div>
          
          <div className="relative">
            <div className="aspect-[4/5] rounded-2xl bg-gradient-card border border-border overflow-hidden shadow-card relative">
              <img 
                src={imageUrl} 
                alt={`${name} - ${jobTitle}`} 
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-8 bg-gradient-to-t from-background/90 to-transparent">
                <div className="flex items-center gap-4">
                  <img 
                    src={imageUrl} 
                    alt={name} 
                    className="w-12 h-12 rounded-full object-cover border-2 border-primary/30"
                  />
                  <div>
                    <p className="font-semibold text-foreground">{name}</p>
                    <p className="text-sm text-muted-foreground">{jobTitle}</p>
                  </div>
                </div>
              </div>
            </div>
            <div className="absolute -z-10 top-8 -right-8 w-full h-full rounded-2xl border border-primary/20 hidden sm:block" />
          </div>
        </div>
      </div>
    </section>
  );
};

export default About;
