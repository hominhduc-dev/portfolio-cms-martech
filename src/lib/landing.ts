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
  discipline: "Marketing",
  specialty: "Technology",
  signature: "NH / 01",
  caption: "CRM · Email · Automation",
  experienceText: "My experience ↓",
  experienceLink: "#journey",
  freelanceText: "Freelance services ↗",
  freelanceLink: "#services",
  toolkitLabel: "My toolkit",
  servicesLabel: "Services",
  servicesTitle: "How I can",
  servicesAccent: "help.",
  servicesIntro:
    "From email infrastructure to full automation systems, I help you build the technical foundation your business needs.",
  journeyLabel: "My Journey",
  journeyTitle: "From Marketing to Engineering",
  journeyIntro: "The path I took — and the one I want to make easier for you.",
  insightsLabel: "Insights",
  insightsTitle: "Field",
  insightsAccent: "notes.",
  articlesText: "Browse all articles →",
  contactLabel: "Contact",
  contactTitle: "Let’s build something",
  contactAccent: "together.",
  contactIntro:
    "Have a role in mind or a project you’d like to build? Tell me about your team and what you need.",
  nameHint: "Nhan Ho",
  emailHint: "you@example.com",
  messageHint: "Describe what you need help with...",
  nameLabel: "Full name",
  emailLabel: "Email",
  messageLabel: "Message",
  submitText: "Send message",
  footerLine: "Marketing Operations & Software Engineering",
  copyright: "All rights reserved.",
  contactButton: "Let’s talk ↗",
  seoDescription: "",
  logoUrl: "",
  workflowUrl: "",
  heroTitle: "Build Systems That",
  heroHighlight: "Scale Your Business",
  heroSubtitle:
    "I help online businesses build stable systems around email marketing, CRM, and n8n automation - so they can grow without breaking.",
  heroPrimaryText: "Let's Work Together",
  heroPrimaryLink: "/#contact",
  heroSecondaryText: "Explore Guides",
  heroSecondaryLink: "/blog",

  aboutBadge: "About Me",
  aboutTitle: "Where Marketing Meets Engineering",
  aboutDescription: [
    "I'm Nhan Ho - a marketing operations specialist who taught himself software engineering. I bridge the gap between business strategy and technical execution.",
    "On this site, you'll learn how all parts of a company connect, from campaigns to backend workflows. I share my journey of moving from marketing into software engineering.",
    "My mission is to teach marketers and founders how to enter this technical side of the industry with clear guides, real examples, and services you can hire me for.",
  ],
  aboutImageUrl: "/profile_image.jpg",
  aboutJobTitle: "Marketing Ops & Engineer",

  ctaTitle: "Ready to Build Systems That Scale?",
  ctaSubtitle:
    "Let's talk about how I can help you connect your marketing and engineering—or teach you how to do it yourself.",
  ctaPrimaryText: "Get in Touch",
  ctaPrimaryLink: "/#contact",
  ctaSecondaryText: "Read the Guides",
  ctaSecondaryLink: "/blog",
};

const defaultServices = [
  {
    title: "Email Marketing Systems",
    description:
      "Build automated email sequences, segmentation strategies, and deliverability optimization that actually converts.",
    icon: "mail",
  },
  {
    title: "CRM Architecture",
    description:
      "Design and implement CRM systems that give you a single source of truth for all customer interactions.",
    icon: "database",
  },
  {
    title: "n8n Automation",
    description:
      "Create custom workflows that connect your tools, eliminate manual work, and scale your operations.",
    icon: "workflow",
  },
  {
    title: "Technical Consulting",
    description:
      "Get guidance on bridging marketing and engineering - from API integrations to custom solutions.",
    icon: "code",
  },
];
const defaultJourney = [
  {
    category: "Marketing",
    title: "Started in Digital Marketing",
    description:
      "Managed campaigns, analyzed data, and discovered the power of automation.",
  },
  {
    category: "Operations",
    title: "Marketing Operations Lead",
    description:
      "Built email systems, CRM workflows, and learned to think in systems.",
  },
  {
    category: "Engineering",
    title: "Self-Taught Engineering",
    description:
      "Learned to code to build better tools - APIs, integrations, and custom solutions.",
  },
  {
    category: "Now",
    title: "Helping Others Bridge the Gap",
    description:
      "Teaching marketers and founders how to enter the technical side of business.",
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
  tools: ["n8n", "React", "Node.js", "Prisma", "Supabase"],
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
