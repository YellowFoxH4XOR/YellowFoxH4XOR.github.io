import fs from "node:fs";
import path from "node:path";
import type { ReactElement } from "react";
import { site } from "@/lib/site";

/**
 * Shared social-card design: the homepage opening's yellow, ink and typeface,
 * so a shared link is recognisable as this site.
 *
 * Fonts are vendored into `src/app/_og-fonts` and read from disk. Satori
 * cannot use WOFF2 (which is all `next/font` produces), and fetching from
 * Google at build time would put the network on the build path, which this
 * project deliberately keeps clean.
 */

export const OG_SIZE = { width: 1200, height: 630 } as const;

const FONT_DIR = path.join(process.cwd(), "src", "app", "_og-fonts");

let cachedFonts: OgFont[] | null = null;

type OgFont = {
  name: string;
  data: Buffer;
  weight: 400 | 700;
  style: "normal";
};

export function ogFonts(): OgFont[] {
  cachedFonts ??= ([[400, "Regular"], [700, "Bold"]] as const).map(([weight, file]) => ({
    name: "Familjen Grotesk",
    data: fs.readFileSync(path.join(FONT_DIR, `FamiljenGrotesk-${file}.ttf`)),
    weight,
    style: "normal" as const,
  }));
  return cachedFonts;
}

// --signal and --signal-ink from tokens.css in sRGB: Satori has no CSS
// variables and no oklch().
const signal = "#f8c20d";
const ink = "#14172c";

export function OgCard({
  title,
  footerLeft,
  titleSize,
}: {
  title: string;
  footerLeft: string;
  /** Drop for long titles so they still fit three lines. */
  titleSize: number;
}): ReactElement {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "60px 64px 56px",
        background: signal,
        color: ink,
        fontFamily: "Familjen Grotesk",
      }}
    >
      <div
        style={{
          display: "flex",
          fontSize: titleSize,
          fontWeight: 700,
          letterSpacing: "-0.045em",
          lineHeight: 0.96,
        }}
      >
        {title}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 32 }}>
        <span>{footerLeft}</span>
        <span>{site.url.replace(/^https?:\/\//, "")}</span>
      </div>
    </div>
  );
}
