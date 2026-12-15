import "@/index.css";
import "./editorial.css";
import "./motion.css";
import { Inter } from "next/font/google";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { getSiteUrl } from "@/lib/seo";
import Providers from "./providers";

// Self-hosted by Next and preloaded, instead of a render-blocking Google Fonts
// @import. Inter is a variable font, so every weight comes from one file.
const inter = Inter({ subsets: ["latin", "vietnamese"], display: "swap", variable: "--font-inter" });

export const metadata = { metadataBase: new URL(getSiteUrl()), icons: { icon: "/nh-icon.svg" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={inter.variable} suppressHydrationWarning data-scroll-behavior="smooth"><body>
    <Providers>{children}</Providers>
    {process.env.VERCEL === "1" && <SpeedInsights />}
  </body></html>;
}
