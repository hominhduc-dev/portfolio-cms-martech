import "./globals.css";
import "./story.css";
import { Inter } from "next/font/google";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata } from "next";
import { AUTHOR_NAME, SITE_NAME, feedAlternates, getSiteUrl, isIndexable } from "@/lib/seo";
import { content } from "@/lib/content";
import { themeSchema, type Landing } from "@/lib/landing";
import Providers from "./app-providers";

// Self-hosted by Next and preloaded, instead of a render-blocking Google Fonts
// @import. Inter is a variable font, so every weight comes from one file.
const inter = Inter({ subsets: ["latin", "vietnamese"], display: "swap", variable: "--font-inter" });

const indexable = isIndexable();
const verification = {
  google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
  other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined,
};

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  // Pages without their own title (404, errors) still read "… | Nhan Ho".
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  applicationName: SITE_NAME,
  authors: [{ name: AUTHOR_NAME, url: getSiteUrl() }],
  creator: AUTHOR_NAME,
  publisher: AUTHOR_NAME,
  icons: { icon: "/nh-icon.svg", apple: "/profile_image.jpg" },
  formatDetection: { telephone: false, address: false, email: false },
  robots: indexable
    ? {
        index: true,
        follow: true,
        // Let Google show large image previews and full snippets (Discover, rich results).
        googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
      }
    : { index: false, follow: false },
  alternates: { types: feedAlternates },
  ...(verification.google || verification.other ? { verification } : {}),
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  // Keep the admin and login screens available even if the content API is offline.
  const site = await content<Partial<Landing>>("/site").catch(() => null);
  const defaultTheme = themeSchema.catch("light").parse(site?.design?.defaultTheme);
  return <html lang="en" className={`${inter.variable}${defaultTheme === "dark" ? " dark" : ""}`} suppressHydrationWarning data-scroll-behavior="smooth"><body>
    <Providers defaultTheme={defaultTheme}>{children}</Providers>
    {process.env.VERCEL === "1" && <SpeedInsights />}
  </body></html>;
}
