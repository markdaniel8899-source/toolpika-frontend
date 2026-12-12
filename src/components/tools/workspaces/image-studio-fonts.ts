/**
 * The eight typefaces offered by the canvas tools (watermark, meme).
 *
 * Five of them are self-hosted through `next/font` so the menu preview and the
 * exported pixels always use the same face, with no runtime request to a font
 * CDN. Georgia and Impact are operating-system faces that ship with Windows
 * and macOS, so they are referenced by name with a sensible fallback stack.
 */

export interface StudioFontOption {
  id: string;
  label: string;
  /** CSS custom property that resolves the self-hosted family, when there is one. */
  cssVar?: string;
  /** Literal font stack used when no custom property applies. */
  stack?: string;
  /** Fallback families appended after the resolved family. */
  fallback: string;
  /** Weight used for the canvas rendering and the menu preview. */
  weight: number;
}

export const STUDIO_FONT_OPTIONS: StudioFontOption[] = [
  {
    id: "inter",
    label: "Inter Sans",
    cssVar: "--font-inter",
    fallback: "system-ui, -apple-system, sans-serif",
    weight: 700,
  },
  {
    id: "georgia",
    label: "Georgia Serif",
    stack: "Georgia, 'Times New Roman', Times, serif",
    fallback: "serif",
    weight: 700,
  },
  {
    id: "jetbrains",
    label: "JetBrains Mono",
    cssVar: "--font-jetbrains-mono",
    fallback: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    weight: 700,
  },
  {
    id: "impact",
    label: "Impact Classic",
    stack: "Impact, 'Arial Black', 'Helvetica Neue', sans-serif",
    fallback: "sans-serif",
    weight: 700,
  },
  {
    id: "oswald",
    label: "Oswald Bold",
    cssVar: "--font-oswald",
    fallback: "sans-serif",
    weight: 700,
  },
  {
    id: "playfair",
    label: "Playfair Display",
    cssVar: "--font-playfair-display",
    fallback: "Georgia, serif",
    weight: 700,
  },
  {
    id: "montserrat",
    label: "Montserrat",
    cssVar: "--font-montserrat",
    fallback: "system-ui, sans-serif",
    weight: 700,
  },
  {
    id: "caveat",
    label: "Caveat Script",
    cssVar: "--font-caveat",
    fallback: "'Brush Script MT', cursive",
    weight: 600,
  },
];

export function findStudioFont(id: string): StudioFontOption {
  return STUDIO_FONT_OPTIONS.find((option) => option.id === id) ?? STUDIO_FONT_OPTIONS[0];
}

/**
 * The font stack used by the DOM (menu preview and live overlay). It keeps the
 * CSS custom property so the browser swaps the real face in by itself.
 */
export function studioFontCss(option: StudioFontOption): string {
  if (option.cssVar) return `var(${option.cssVar}), ${option.fallback}`;
  return option.stack ?? option.fallback;
}

/**
 * The font stack used by the canvas. CSS custom properties are not valid in a
 * `ctx.font` value, so the resolved family name is read from the document.
 */
export function studioFontCanvas(option: StudioFontOption): string {
  if (!option.cssVar) return option.stack ?? option.fallback;
  if (typeof window === "undefined" || !document.documentElement) {
    return option.fallback;
  }
  const raw = getComputedStyle(document.documentElement).getPropertyValue(option.cssVar).trim();
  if (!raw) return option.fallback;
  return `${raw}, ${option.fallback}`;
}

/** The family names inside a resolved stack, without quotes. */
export function fontFamilies(stack: string): string[] {
  return stack
    .split(",")
    .map((part) => part.trim().replace(/^['"]|['"]$/gu, ""))
    .filter(Boolean);
}

/**
 * Wait for every family in a stack to be ready so the first canvas draw does
 * not silently fall back to the default face.
 */
export async function ensureFontsLoaded(stack: string, weight = 700): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all(
    fontFamilies(stack).map(async (family) => {
      try {
        await document.fonts.load(`${weight} 40px "${family}"`);
      } catch {
        // A missing face is not fatal: the canvas simply uses the next family.
      }
    }),
  );
}
