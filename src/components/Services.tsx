import { Bot, Code, Database, Mail, Sparkles, Workflow } from "lucide-react";
import WorkflowImage from "./WorkflowImage";
import SectionFlow from "./SectionFlow";

import type { Landing } from "@/lib/landing";

const iconMap: Record<string, typeof Workflow> = {
  ai: Bot,
  bot: Bot,
  sparkles: Sparkles,
  workflow: Workflow,
  automation: Workflow,
  n8n: Workflow,
  database: Database,
  crm: Database,
  code: Code,
  api: Code,
  mail: Mail,
  email: Mail,
};

const Services = ({
  items,
  copy,
  still,
}: {
  still: boolean;
  items: Landing["services"];
  copy: Landing["content"];
}) => {
  const services = items.map((s) => ({
    ...s,
    icon: s.icon || "workflow",
  }));

  return (
    <SectionFlow id="services">
      <div className="container mx-auto max-w-6xl">
        <div className="service-heading mb-10">
          <div className="story-slot" aria-hidden="true" />
          <span className="kicker mb-4">{copy.servicesLabel}</span>
          <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-semibold mb-4">
            {copy.servicesTitle} <em>{copy.servicesAccent}</em>
          </h2>
          <p className="text-muted-foreground max-w-2xl">
            {copy.servicesIntro}
          </p>
        </div>

        <div className="service-scenes">
          <div className="workflow-pin">
            {copy.workflowUrl ? (
              <img src={copy.workflowUrl} alt={copy.servicesTitle} />
            ) : (
              <WorkflowImage still={still} />
            )}
          </div>
          <div className="service-list grid gap-4 sm:gap-6">
            {services.map((service, index) => (
              <div
                key={service.id ?? index}
                data-service={service.icon.toLowerCase()}
                tabIndex={copy.workflowUrl ? undefined : 0}
                data-number={String(index + 1).padStart(2, "0")}
                className="service-card group p-5 sm:p-8 rounded-2xl bg-gradient-card border border-border hover:border-primary/30 transition-shadow duration-300 hover:shadow-glow"
              >
                <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mb-6 group-hover:bg-primary/20 transition-colors">
                  {(() => {
                    const Icon =
                      iconMap[(service.icon || "").toLowerCase()] || Workflow;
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
      </div>
    </SectionFlow>
  );
};

export default Services;
