import "@/index.css";
import "./editorial.css";
import "./motion.css";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { getSiteUrl } from "@/lib/seo";
import Providers from "./providers";

export const metadata = { metadataBase: new URL(getSiteUrl()), icons: { icon: "/nhanhoicon.svg" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth"><body>
    <Providers>{children}</Providers>
    {process.env.VERCEL === "1" && <SpeedInsights />}
  </body></html>;
}
