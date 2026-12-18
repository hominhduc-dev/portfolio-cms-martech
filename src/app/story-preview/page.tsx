import { notFound } from "next/navigation";
import LandingPage from "@/components/LandingPage";
import { normalizeLanding } from "@/lib/landing";

export default function StoryPreview() {
  if (process.env.NODE_ENV !== "development") notFound();
  const data = normalizeLanding({});
  data.content.aboutDescription[0] =
    "I started in marketing operations and taught myself software engineering. Now I build production n8n workflows, AI agents, and CRM systems that keep operations running smoothly.";
  data.design.menu = data.design.menu
    .filter((item) => item.href.startsWith("/#"))
    .map((item) => ({
      ...item,
      href: item.href.slice(1),
    }));
  data.design.footer = data.design.menu;
  data.content.heroPrimaryLink = "#contact";
  data.content.ctaPrimaryLink = "#contact";
  data.content.heroSecondaryLink = "";
  data.content.ctaSecondaryLink = "";
  return (
    <LandingPage
      data={data}
      posts={[
        {
          title: "Build an AI Lead Qualification Agent in n8n",
          slug: "n8n-ai-lead-qualification-agent",
        },
        { title: "Send Website Form Leads to Your CRM with n8n", slug: "n8n-webhook-lead-to-crm" },
        { title: "Self-Hosting n8n in Production with Docker", slug: "self-host-n8n-docker-production" },
      ]}
      preview
    />
  );
}

