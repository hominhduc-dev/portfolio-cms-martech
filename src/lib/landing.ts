import { z } from "zod";

const clientReviewSchema = z.object({
  name: z.string().trim().min(1).max(120),
  quote: z.string().trim().min(1).max(2000),
  url: z.string().trim().max(2048).url().refine(
    (value) => /^https?:\/\//i.test(value),
    "Use a public HTTP or HTTPS review link",
  ),
});
export type ClientReview = z.infer<typeof clientReviewSchema>;

export const defaultContent = {
  clientReviews: [] as ClientReview[],
  brand: "Nhan Ho",
  greeting: "Hello, I’m",
  firstName: "Nhan",
  lastName: "Ho.",
  discipline: "n8n",
  specialty: "AI Automation",
  signature: "NH / 01",
  caption: "n8n · AI Agents · RevOps",
  experienceText: "My experience ↓",
  experienceLink: "#journey",
  freelanceText: "Freelance services ↗",
  freelanceLink: "#services",
  toolkitLabel: "My toolkit",
  servicesLabel: "Services",
  servicesTitle: "How I can",
  servicesAccent: "help.",
  servicesIntro:
    "From production n8n workflows and AI agents to CRM architecture and custom APIs, I build reliable automation systems that scale with your team.",
  journeyLabel: "My Journey",
  journeyTitle: "From Marketing Ops to AI Automation",
  journeyIntro: "Why operational context makes every workflow more reliable.",
  insightsLabel: "Insights",
  insightsTitle: "Field",
  insightsAccent: "notes.",
  articlesText: "Browse all articles →",
  contactLabel: "Contact",
  contactTitle: "Let’s build something",
  contactAccent: "together.",
  contactIntro:
    "Have a workflow to automate, an AI agent to ship, or a role in mind? Tell me about your stack and what you want to solve.",
  nameHint: "Nhan Ho",
  emailHint: "you@example.com",
  messageHint: "Describe the workflow, tools, or bottleneck you want to automate...",
  nameLabel: "Full name",
  emailLabel: "Email",
  messageLabel: "Message",
  submitText: "Send message",
  footerLine: "AI & n8n Automation Engineering · Marketing Ops",
  copyright: "All rights reserved.",
  contactButton: "Let’s talk ↗",
  seoDescription:
    "AI & n8n automation engineer building production workflows, AI agents, CRM pipelines, and custom integrations for growing businesses.",
  logoUrl: "",
  workflowUrl: "",
  heroTitle: "AI & n8n Automation",
  heroHighlight: "Systems That Scale",
  heroSubtitle:
    "I build production n8n workflows, AI agents, and CRM integrations that eliminate manual busywork—backed by real marketing operations experience.",
  heroPrimaryText: "Let's Work Together",
  heroPrimaryLink: "/#contact",
  heroSecondaryText: "Explore Guides",
  heroSecondaryLink: "/blog",

  aboutBadge: "About Me",
  aboutTitle: "Where AI Automation Meets Marketing Ops",
  aboutDescription: [
    "I'm Nhan Ho — an AI & n8n automation engineer who started in marketing operations and taught myself software engineering. Because I've run campaigns, CRMs, and revenue pipelines firsthand, I build automations that solve real operational bottlenecks.",
    "I design production n8n workflows, AI agent pipelines, and custom API integrations with proper error handling, clean data models, and self-hosted reliability—so systems keep working as your business grows.",
    "On this site, I share practical field notes on n8n, AI workflows, CRM architecture, and technical marketing ops—alongside the systems and services I build for clients.",
  ],
  aboutImageUrl: "/profile_image.jpg",
  aboutJobTitle: "AI & n8n Automation Engineer",

  ctaTitle: "Ready to Automate What Slows You Down?",
  ctaSubtitle:
    "Tell me about the manual workflow, AI use case, or CRM bottleneck you want to solve—and let's design a system that lasts.",
  ctaPrimaryText: "Get in Touch",
  ctaPrimaryLink: "/#contact",
  ctaSecondaryText: "Read the Guides",
  ctaSecondaryLink: "/blog",
};

export const defaultServices = [
  {
    title: "n8n Workflow Automation",
    description:
      "Design and deploy resilient n8n workflows—cloud or self-hosted—with webhooks, retries, logging, and error alerts that eliminate manual busywork.",
    icon: "workflow",
  },
  {
    title: "AI Agents & LLM Workflows",
    description:
      "Build practical AI agents for lead qualification, document extraction, support triage, and content ops with structured outputs and human-in-the-loop guardrails.",
    icon: "ai",
  },
  {
    title: "CRM & Marketing Systems",
    description:
      "Architect clean CRM data models, lifecycle attribution, and automated email infrastructure so sales and marketing share one reliable source of truth.",
    icon: "database",
  },
  {
    title: "Custom APIs & Integrations",
    description:
      "Connect tools that do not talk natively using custom webhooks, TypeScript/Node.js services, and backend engineering built for production.",
    icon: "code",
  },
];
export const defaultJourney = [
  {
    category: "Marketing",
    title: "Started in Digital Marketing",
    description:
      "Ran acquisition campaigns, analyzed funnel metrics, and saw firsthand how broken handoffs and manual tasks slow teams down.",
  },
  {
    category: "Operations",
    title: "Marketing Operations & CRM",
    description:
      "Designed email infrastructure, CRM data models, and lifecycle workflows—learning to think in end-to-end revenue systems.",
  },
  {
    category: "Engineering",
    title: "Self-Taught Software Engineering",
    description:
      "Learned TypeScript, Node.js, APIs, and databases to move beyond fragile no-code hacks and build maintainable integrations.",
  },
  {
    category: "Now",
    title: "AI & n8n Automation Engineering",
    description:
      "Building production n8n workflows, AI agents, and connected business systems—and sharing practical guides for builders and teams.",
  },
];

export const sections = [
  "hero",
  "toolkit",
  "about",
  "services",
  "journey",
  "insights",
  "cta",
  "contact",
] as const;
export type Section = (typeof sections)[number];
export const names = {
  hero: "Hero",
  toolkit: "Toolkit",
  about: "About",
  services: "Services",
  journey: "Journey",
  insights: "Insights",
  cta: "Call to action",
  contact: "Contact",
};
export const tools = [
  "n8n",
  "Claude",
  "Anthropic",
  "Google Gemini",
  "LangChain",
  "Python",
  "Make",
  "Zapier",
  "HubSpot",
  "Ollama",
  "React",
  "Node.js",
  "Prisma",
  "Supabase",
  "Next.js",
  "TypeScript",
  "PostgreSQL",
  "Vercel",
  "Figma",
  "Docker",
  "GitHub",
] as const;
const url = z
  .string()
  .trim()
  .max(2048)
  .refine(
    (value) =>
      !/[\\\x00-\x1f]/.test(value) &&
      (/^\/(?!\/)/.test(value) ||
        /^#[a-z0-9_-]+$/i.test(value) ||
        (/^https?:\/\//i.test(value) && URL.canParse(value)) ||
        /^mailto:[^\s@]+@[^\s@]+$/i.test(value)),
    "Use /path, #section, https:// or mailto:",
  );
const image = z.union([
  z.literal(""),
  url.refine((v) => /^(https?:\/\/|\/)/i.test(v), "Use an image URL or /path"),
]);
const required = z.string().trim().min(1).max(5000);
const shape = Object.fromEntries(
  Object.keys(defaultContent).map((k) => [
    k,
    k.endsWith("Link")
      ? url
      : k.endsWith("Url")
        ? image
        : k === "aboutDescription"
          ? z
              .array(z.string())
              .transform((rows) => rows.map((r) => r.trim()).filter(Boolean))
              .pipe(z.array(required).min(1))
          : [
                "seoDescription",
                "lastName",
                "servicesAccent",
                "contactAccent",
                "insightsAccent",
              ].includes(k)
            ? z.string().max(5000)
            : required,
  ]),
);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const links = z.array(z.object({ label: required, href: url })).max(10);
const card = z.object({
  id: z.number().int().positive().optional(),
  title: required,
  published: z.boolean(),
});
export const themeSchema = z.enum(["light", "dark", "system"]);

export const landingSchema = z.object({
  content: z.object({
    ...shape,
    clientReviews: z.array(clientReviewSchema).max(20).default([]),
  }) as unknown as z.ZodType<typeof defaultContent>,
  services: z
    .array(card.extend({ description: required, icon: z.string().nullish() }))
    .max(100),
  journey: z
    .array(
      card.extend({
        description: z.string().nullish(),
        subtitle: z.string().nullish(),
        category: z.string().nullish(),
      }),
    )
    .max(100),
  design: z.object({
    order: z
      .array(z.enum(sections))
      .length(sections.length)
      .refine((a) => new Set(a).size === sections.length),
    hidden: z
      .array(z.enum(sections))
      .refine(
        (a) => new Set(a).size < sections.length,
        "Keep at least one section visible",
      ),
    still: z.array(z.enum(sections)),
    motion: z.boolean(),
    light: color,
    dark: color,
    defaultTheme: themeSchema.default("light"),
    showHeader: z.boolean(),
    showFooter: z.boolean(),
    menu: links,
    footer: links,
    tools: z
      .array(z.enum(tools))
      .min(1)
      .max(tools.length)
      .refine((values) => values.length === new Set(values).size),
    postCount: z.number().int().min(1).max(10),
    speed: z.number().int().min(8).max(90),
  }),
});
export type Landing = z.infer<typeof landingSchema>;
export type Draft = Landing & { revision: string };
const anchors = ["about", "services", "journey"].map((id) => ({
  label: names[id as Section],
  href: "/#" + id,
}));
export const initialDesign: Landing["design"] = {
  order: ["hero", "about", "toolkit", "services", "journey", "insights", "cta", "contact"],
  hidden: [],
  still: [],
  motion: true,
  light: "#2556f8",
  dark: "#80aaff",
  defaultTheme: "light",
  showHeader: true,
  showFooter: true,
  menu: [
    { label: "Home", href: "/" },
    ...anchors,
    { label: "Work", href: "/projects" },
    { label: "Insights", href: "/blog" },
  ],
  footer: anchors,
  tools: [
    "n8n",
    "Claude",
    "Google Gemini",
    "Python",
    "TypeScript",
    "Node.js",
    "PostgreSQL",
    "Docker",
    "Supabase",
  ],
  postCount: 3,
  speed: 26,
};

export function normalizeLanding(data: Partial<Landing>): Landing {
  // Legacy installations used demo cards only when no records were published.
  function cards<T extends { published?: boolean }>(
    rows: T[] | undefined,
    defaults: T[],
  ): T[] {
    if (data.design || rows?.some((row) => row.published !== false))
      return rows ?? [];
    return [...(rows ?? []), ...defaults];
  }
  return {
    content: {
      ...defaultContent,
      ...data.content,
      aboutImageUrl: data.content?.aboutImageUrl ?? "",
    },
    design: { ...initialDesign, ...data.design },
    services: cards(
      data.services,
      defaultServices.map((s) => ({ ...s, published: true })),
    ),
    journey: cards(
      data.journey,
      defaultJourney.map((s) => ({ ...s, published: true })),
    ),
  };
}
