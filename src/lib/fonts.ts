import localFont from "next/font/local";
import type { CSSProperties } from "react";

/**
 * Every typeface used by the site, self-hosted from `src/assets/fonts`.
 *
 * The files are checked in, so `next dev` and `next build` never have to
 * reach fonts.gstatic.com. That matters because the development server gives
 * the Google Fonts download a three second timeout, and a slow link would
 * otherwise fail every page with a 500.
 *
 * Google ships one file per unicode subset. `next/font` cannot attach a
 * different `unicode-range` to each file of a `src` array, so each subset is
 * loaded as its own family and the families are stacked in the CSS variable.
 * The browser walks a font stack per character, so the latin file serves the
 * latin glyphs, the latin-extended file serves the extra European glyphs and
 * the cyrillic file serves the Russian glyphs.
 */

/* -------------------------------------------------------------------------- */
/* Inter — body / UI typeface                                                  */
/* -------------------------------------------------------------------------- */

const interLatin = localFont({
  src: "../assets/fonts/inter-latin.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  preload: true,
  fallback: ["Arial", "sans-serif"],
});

const interLatinExt = localFont({
  src: "../assets/fonts/inter-latin-ext.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  preload: false,
  fallback: ["Arial", "sans-serif"],
});

const interCyrillic = localFont({
  src: "../assets/fonts/inter-cyrillic.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  preload: false,
  fallback: ["Arial", "sans-serif"],
});

/* -------------------------------------------------------------------------- */
/* Plus Jakarta Sans — navigation / UI accent typeface                        */
/* -------------------------------------------------------------------------- */

const jakartaLatin = localFont({
  src: "../assets/fonts/jakarta-latin.woff2",
  weight: "200 800",
  style: "normal",
  display: "swap",
  preload: true,
  fallback: ["Arial", "sans-serif"],
});

const jakartaLatinExt = localFont({
  src: "../assets/fonts/jakarta-latin-ext.woff2",
  weight: "200 800",
  style: "normal",
  display: "swap",
  preload: false,
  fallback: ["Arial", "sans-serif"],
});

/* -------------------------------------------------------------------------- */
/* Instrument Serif — the editorial accent word                               */
/* -------------------------------------------------------------------------- */

const displayLatinItalic = localFont({
  src: "../assets/fonts/display-latin-italic.woff2",
  weight: "400",
  style: "italic",
  display: "swap",
  preload: true,
  fallback: ["Times New Roman", "serif"],
});

/* -------------------------------------------------------------------------- */
/* Canvas tool typefaces                                                       */
/* -------------------------------------------------------------------------- */

const jetBrainsMonoLatin = localFont({
  src: "../assets/fonts/jetbrains-mono-latin.woff2",
  weight: "100 800",
  style: "normal",
  display: "swap",
  preload: false,
  fallback: ["ui-monospace", "monospace"],
});

const oswaldLatin = localFont({
  src: "../assets/fonts/oswald-latin.woff2",
  weight: "200 700",
  style: "normal",
  display: "swap",
  preload: false,
  fallback: ["sans-serif"],
});

const playfairDisplayLatin = localFont({
  src: "../assets/fonts/playfair-display-latin.woff2",
  weight: "400 900",
  style: "normal",
  display: "swap",
  preload: false,
  fallback: ["Times New Roman", "serif"],
});

const montserratLatin = localFont({
  src: "../assets/fonts/montserrat-latin.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  preload: false,
  fallback: ["Arial", "sans-serif"],
});

const caveatLatin = localFont({
  src: "../assets/fonts/caveat-latin.woff2",
  weight: "400 700",
  style: "normal",
  display: "swap",
  preload: false,
  fallback: ["cursive"],
});

/* -------------------------------------------------------------------------- */
/* The CSS custom properties every layout has to apply to <html>               */
/* -------------------------------------------------------------------------- */

type LoadedFont = { style: { fontFamily: string } };

/** The family name of a loaded font, without its fallback stack. */
function family(font: LoadedFont): string {
  return font.style.fontFamily.split(",")[0].trim();
}

/** Stack the unicode subsets of a family so the browser can pick per glyph. */
function stack(fonts: LoadedFont[], fallbacks: string): string {
  return `${fonts.map(family).join(", ")}, ${fallbacks}`;
}

/**
 * The font custom properties consumed by `tailwind.config.ts`, by
 * `globals.css` and by the canvas tools (which read them off
 * `document.documentElement`).
 */
export const fontVariables = {
  "--font-inter": stack([interLatin, interLatinExt, interCyrillic], "Arial, sans-serif"),
  "--font-jakarta": stack([jakartaLatin, jakartaLatinExt], "Arial, sans-serif"),
  "--font-display": stack([displayLatinItalic], '"Times New Roman", serif'),
  "--font-jetbrains-mono": stack([jetBrainsMonoLatin], "ui-monospace, monospace"),
  "--font-oswald": stack([oswaldLatin], "Arial Narrow, sans-serif"),
  "--font-playfair-display": stack([playfairDisplayLatin], '"Times New Roman", serif'),
  "--font-montserrat": stack([montserratLatin], "Arial, sans-serif"),
  "--font-caveat": stack([caveatLatin], "cursive"),
} as CSSProperties;
