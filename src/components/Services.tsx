import { Mail, Database, Workflow, Code } from "lucide-react";

type ServiceItem = {
  id?: number;
  title: string;
  description: string;
  icon?: string | null;
};

type ServicesProps = {
  items?: ServiceItem[];
};

const defaultServices: ServiceItem[] = [
  {
    title: "Email Marketing Systems",
    description: "Build automated email sequences, segmentation strategies, and deliverability optimization that actually converts.",
    icon: "mail",
  },
  {
    title: "CRM Architecture",
    description: "Design and implement CRM systems that give you a single source of truth for all customer interactions.",
    icon: "database",
  },
  {
    title: "n8n Automation",
    description: "Create custom workflows that connect your tools, eliminate manual work, and scale your operations.",
    icon: "workflow",
  },
  {
    title: "Technical Consulting",
    description: "Get guidance on bridging marketing and engineering - from API integrations to custom solutions.",
    icon: "code",
  },
];

const iconMap: Record<string, any> = {
  mail: Mail,
  email: Mail,
  database: Database,
  crm: Database,
  workflow: Workflow,
  automation: Workflow,
  code: Code,
};

const Services = ({ items }: ServicesProps) => {
  const services = (items && items.length ? items : defaultServices).map((s) => ({
    ...s,
    icon: s.icon || "mail",
  }));

  return (
    <section id="services" className="py-16 sm:py-24 px-4 sm:px-6">
      <div className="container mx-auto max-w-6xl">
        <div className="text-center mb-16">
          <span className="inline-block text-primary text-sm font-medium tracking-wider uppercase mb-4">
            Services
          </span>
          <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-semibold mb-4">
            How I Can Help
          </h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            From email infrastructure to full automation systems, I help you build the technical foundation your business needs.
          </p>
        </div>

        <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
          {services.map((service, index) => (
            <div
              key={service.title}
              className="group p-8 rounded-2xl bg-gradient-card border border-border hover:border-primary/30 transition-all duration-300 hover:shadow-glow"
            >
              <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mb-6 group-hover:bg-primary/20 transition-colors">
                {(() => {
                  const Icon = iconMap[(service.icon || "").toLowerCase()] || Mail;
                  return <Icon className="w-7 h-7 text-primary" />;
                })()}
              </div>
              <h3 className="font-display text-xl font-semibold mb-3 text-foreground">
                {service.title}
              </h3>
              <p className="text-muted-foreground leading-relaxed">
                {service.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Services;
