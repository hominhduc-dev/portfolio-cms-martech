import "./globals.css";
import "./story.css";
import { Inter } from "next/font/google";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { getSiteUrl } from "@/lib/seo";
import { content } from "@/lib/content";
import { themeSchema, type Landing } from "@/lib/landing";
import Providers from "./app-providers";

// Self-hosted by Next and preloaded, instead of a render-blocking Google Fonts
// @import. Inter is a variable font, so every weight comes from one file.
const inter = Inter({ subsets: ["latin", "vietnamese"], display: "swap", variable: "--font-inter" });

export const metadata = { metadataBase: new URL(getSiteUrl()), icons: { icon: "/nh-icon.svg" } };

export default async function Layout({ children }: { children: React.ReactNode }) {
  // Keep the admin and login screens available even if the content API is offline.
  const site = await content<Partial<Landing>>("/site").catch(() => null);
  const defaultTheme = themeSchema.catch("light").parse(site?.design?.defaultTheme);
  return <html lang="en" className={`${inter.variable}${defaultTheme === "dark" ? " dark" : ""}`} suppressHydrationWarning data-scroll-behavior="smooth"><body>
    <Providers defaultTheme={defaultTheme}>{children}</Providers>
    {process.env.VERCEL === "1" && <SpeedInsights />}
  </body></html>;
}
