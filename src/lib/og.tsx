import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SITE_NAME, getSiteUrl } from "@/lib/seo";

/** The size Facebook, LinkedIn and X expect for large link previews. */
export const OG_SIZE = { width: 1200, height: 630 };

// Be Vietnam Pro (SIL OFL, see assets/fonts/OFL.txt) covers Vietnamese
// diacritics. ImageResponse cannot read the site's woff2 font.
let fonts: Promise<{ name: string; data: Buffer; weight: 500 | 700; style: "normal" }[]> | undefined;
const loadFonts = () =>
  (fonts ??= Promise.all([
    readFile(join(process.cwd(), "assets/fonts/BeVietnamPro-Medium.ttf")),
    readFile(join(process.cwd(), "assets/fonts/BeVietnamPro-Bold.ttf")),
  ]).then(([medium, bold]) => [
    { name: "Be Vietnam Pro", data: medium, weight: 500, style: "normal" },
    { name: "Be Vietnam Pro", data: bold, weight: 700, style: "normal" },
  ]));

const colors = { background: "#FAF8F3", foreground: "#101B37", muted: "#556079", primary: "#2556F8", line: "#E4E1D8" };

/** Fits long titles: smaller type as the title grows, cut past 120 characters. */
export function titleStyle(title: string) {
  const text = title.length > 120 ? title.slice(0, 117).replace(/\s+\S*$/, "") + "…" : title;
  const fontSize = text.length <= 36 ? 80 : text.length <= 60 ? 68 : text.length <= 90 ? 58 : 50;
  return { text, fontSize };
}

export type OgCardInput = {
  /** Small line above the title, such as the post's tags. */
  kicker?: string;
  title: string;
  /** Line under the title, such as "6 min read · Jan 2, 2026". */
  meta?: string;
  brand?: string;
};

export async function ogCard({ kicker, title, meta, brand = SITE_NAME }: OgCardInput) {
  const { text, fontSize } = titleStyle(title);
  const host = getSiteUrl().replace(/^https?:\/\//, "");
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: colors.background,
          color: colors.foreground,
          fontFamily: "Be Vietnam Pro",
          borderTop: `14px solid ${colors.primary}`,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          {kicker ? (
            <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 26, fontWeight: 700, color: colors.primary, letterSpacing: 2, textTransform: "uppercase" }}>
              <div style={{ width: 40, height: 4, background: colors.primary }} />
              {kicker.slice(0, 60)}
            </div>
          ) : null}
          <div style={{ display: "flex", fontSize, fontWeight: 700, lineHeight: 1.12, letterSpacing: -1.5, maxWidth: 1040 }}>{text}</div>
          {meta ? <div style={{ display: "flex", fontSize: 28, fontWeight: 500, color: colors.muted }}>{meta}</div> : null}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderTop: `2px solid ${colors.line}`, paddingTop: 32 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <svg width="64" height="64" viewBox="0 0 80 80">
              <rect width="80" height="80" rx="18" fill={colors.primary} />
              <path fill="white" transform="translate(10 18)" d="M0 44 5 0H15L28 25 31 0H41L39 17H58L55 44H45L47 27H38L36 44H26L13 19 10 44ZM49 10 50 0H60L59 10Z" />
            </svg>
            <div style={{ display: "flex", fontSize: 32, fontWeight: 700 }}>{brand}</div>
          </div>
          <div style={{ display: "flex", fontSize: 26, fontWeight: 500, color: colors.muted }}>{host}</div>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: await loadFonts(),
    },
  );
}
