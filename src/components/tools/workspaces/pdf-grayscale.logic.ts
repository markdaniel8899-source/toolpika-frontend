/**
 * Pure colour maths for the PDF grayscale converter.
 *
 * The canvas work and the pdf-lib call happen in the workspace component.
 * The pixel maths lives here so it can be tested without a browser.
 */

/** The standard luminance weights used by the ITU-R BT.601 formula. */
export const LUMA_RED = 0.299;
export const LUMA_GREEN = 0.587;
export const LUMA_BLUE = 0.114;

export type ContrastMode = "none" | "soft" | "strong";

/** Converts one colour to its grey level. */
export function toGrayscale(r: number, g: number, b: number): number {
  return Math.round(LUMA_RED * r + LUMA_GREEN * g + LUMA_BLUE * b);
}

/**
 * Converts a whole RGBA buffer to grey.
 *
 * The result is written back into the same buffer so a canvas can be handed
 * straight to the image encoder afterwards.
 */
export function applyGrayscale(pixels: Uint8ClampedArray): void {
  for (let index = 0; index + 3 < pixels.length; index += 4) {
    const grey = toGrayscale(pixels[index], pixels[index + 1], pixels[index + 2]);
    pixels[index] = grey;
    pixels[index + 1] = grey;
    pixels[index + 2] = grey;
  }
}

/**
 * Pushes the grey levels apart so the result reads on a black and white page.
 *
 * A value below the midpoint gets darker and a value above it gets lighter,
 * which keeps the mid tones where they were.
 */
export function applyContrast(pixels: Uint8ClampedArray, mode: ContrastMode): void {
  if (mode === "none") return;
  const strength = mode === "soft" ? 1.18 : 1.45;
  for (let index = 0; index + 3 < pixels.length; index += 4) {
    const grey = pixels[index];
    const adjusted = Math.min(255, Math.max(0, Math.round((grey - 128) * strength + 128)));
    pixels[index] = adjusted;
    pixels[index + 1] = adjusted;
    pixels[index + 2] = adjusted;
  }
}

/** Turns a grey level into a pure black and white value. */
export function applyThreshold(pixels: Uint8ClampedArray, threshold = 160): void {
  for (let index = 0; index + 3 < pixels.length; index += 4) {
    const value = pixels[index] < threshold ? 0 : 255;
    pixels[index] = value;
    pixels[index + 1] = value;
    pixels[index + 2] = value;
  }
}

/** A short note about what the chosen contrast mode does. */
export function describeContrast(mode: ContrastMode): string {
  if (mode === "none") return "A straight grey conversion with the original tone range.";
  if (mode === "soft") return "A gentle lift that separates the mid tones a little.";
  return "A strong lift that makes text crisp and fades the background tones.";
}
