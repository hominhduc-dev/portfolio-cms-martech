import { notFound } from "next/navigation";
import LandingPage from "@/components/LandingPage";
import { normalizeLanding } from "@/lib/landing";

export default function StoryPreview() {
  if (process.env.NODE_ENV !== "development") notFound();
  const data = normalizeLanding({});
  data.content.aboutDescription[0] =
    "I started in marketing operations and taught myself software engineering. Now I connect the campaigns people see with the systems behind them.";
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
          title: "Deploying a REST API with Node.js, Express and Prisma",
          slug: "huong-dan-trien-khai-rest-api-voi-node-js-express-tu-a-z",
        },
        { title: "From signup to first email with n8n", slug: "" },
        { title: "What belongs in a CRM?", slug: "" },
      ]}
      preview
    />
  );
}

