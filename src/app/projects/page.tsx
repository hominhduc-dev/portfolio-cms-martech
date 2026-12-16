import { ArrowUpRight } from "lucide-react";
import JsonLd from "@/components/JsonLd";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { content } from "@/lib/content";
import { metadataFor, getSiteUrl } from "@/lib/seo";

type Project = {
  id: number;
  title: string;
  summary: string;
  year: string;
  role: string;
  tags: string[];
  highlights: string[];
  link?: string | null;
};

type ProjectsResponse = {
  data: Project[];
};

export const metadata = metadataFor("Projects | Nhan Ho", "Marketing operations, automation and growth systems.", "/projects");
const Projects = async () => {
  const data = await content<ProjectsResponse>("/projects");
  const projects = data?.data ?? [];
  const siteUrl = getSiteUrl();
  const jsonLd =
    projects.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "ItemList",
          itemListElement: projects.map((project, index) => ({
            "@type": "ListItem",
            position: index + 1,
            item: {
              "@type": "CreativeWork",
              name: project.title,
              description: project.summary,
              url: siteUrl ? `${siteUrl}/projects` : undefined,
            },
          })),
        }
      : undefined;

  return (
    <div className="public-site min-h-screen bg-background">
      
      {jsonLd && <JsonLd value={jsonLd} />}
      <Header />
      <main className="pt-24 sm:pt-32 pb-14 sm:pb-20">
        <div className="container mx-auto">
          <div className="page-title">
            <p className="kicker">Selected Work</p>
            <h1 className="font-display text-4xl md:text-5xl font-semibold text-foreground mb-4">
              Marketing <span>systems.</span>
            </h1>
            <p className="text-muted-foreground text-lg">
              A snapshot of the platforms, workflows, and growth systems I have shipped for
              marketing and revenue teams.
            </p>
          </div>


          {!projects.length && (
            <div className="feature text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>No projects published yet.</span>
              <a href="/#services" className="inline-flex min-h-[44px] items-center text-primary whitespace-nowrap hover:underline">
                Explore services →
              </a>
            </div>
          )}

          {projects.length > 0 && (
            <div className="grid gap-6 md:grid-cols-2">
              {projects.map((project) => (
                <Card key={project.id} className="border-border/60 bg-card/70 shadow-card">
                  <CardHeader className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <Badge variant="outline" className="uppercase text-[11px] tracking-wider">
                        {project.role}
                      </Badge>
                      <span className="text-xs text-muted-foreground">{project.year}</span>
                    </div>
                    <CardTitle className="font-display text-2xl text-foreground">{project.title}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-muted-foreground">{project.summary}</p>
                    {project.tags.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {project.tags.map((tag) => (
                          <Badge key={tag} variant="secondary" className="text-xs">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                    {project.highlights.length > 0 && (
                      <ul className="space-y-2 text-sm text-foreground/80 list-disc list-inside">
                        {project.highlights.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    )}
                    {project.link && (
                      <Button asChild variant="heroOutline" size="sm" className="mt-2 min-h-[44px] sm:min-h-0">
                        <a href={project.link} target="_blank" rel="noreferrer">
                          View project
                          <ArrowUpRight className="ml-1 h-4 w-4" />
                        </a>
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <div className="mt-14 rounded-2xl border border-primary/30 bg-primary/10 p-6 text-center">
            <h2 className="font-display text-2xl text-foreground mb-2">
              Want a tailored growth system?
            </h2>
            <p className="text-muted-foreground mb-4">
              Share your goals and I will help you design the right operations stack.
            </p>
            <Button asChild variant="hero" size="lg">
              <a href="/#contact">Start a project</a>
            </Button>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Projects;
