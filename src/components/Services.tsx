import { Mail, Database, Workflow, Code } from "lucide-react";
import SectionFlow from "./SectionFlow";

import type { Landing } from "@/lib/landing";

const iconMap: Record<string, any> = {
  mail: Mail,
  email: Mail,
  database: Database,
  crm: Database,
  workflow: Workflow,
  automation: Workflow,
  code: Code,
};

const Services = ({
  items,
  copy,
}: {
  items: Landing["services"];
  copy: Landing["content"];
}) => {
  const services = items.map((s) => ({
    ...s,
    icon: s.icon || "mail",
  }));

  return (
    <SectionFlow id="services">
      <div className="container mx-auto max-w-6xl">
        <div className="service-heading mb-10">
          <span className="kicker mb-4">{copy.servicesLabel}</span>
          <h2 className="font-display text-3xl md:text-4xl lg:text-5xl font-semibold mb-4">
            {copy.servicesTitle} <em>{copy.servicesAccent}</em>
          </h2>
          <p className="text-muted-foreground max-w-2xl">
            {copy.servicesIntro}
          </p>
        </div>

        <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
          {services.map((service, index) => (
            <div
              key={service.id ?? index}
              data-number={String(index + 1).padStart(2, "0")}
              className="service-card group p-8 rounded-2xl bg-gradient-card border border-border hover:border-primary/30 transition-shadow duration-300 hover:shadow-glow"
            >
              <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mb-6 group-hover:bg-primary/20 transition-colors">
                {(() => {
                  const Icon =
                    iconMap[(service.icon || "").toLowerCase()] || Mail;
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
    </SectionFlow>
  );
};

export default Services;
