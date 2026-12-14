/**
 * Pure helpers for the PNG to WebP converter.
 *
 * The canvas work happens in the workspace component. The encoding decisions
 * and the size report live here so they can be tested without a browser.
 */

export type WebpMode = "lossy" | "lossless";

export const DEFAULT_WEBP_QUALITY = 80;
export const DEFAULT_WEBP_MODE: WebpMode = "lossy";

export interface SizeComparison {
  beforeBytes: number;
  afterBytes: number;
  savedBytes: number;
  /** Signed percentage change. A negative number means the file got smaller. */
  changePercent: number;
  smaller: boolean;
}

/** Compares the source weight with the exported weight. */
export function compareSizes(beforeBytes: number, afterBytes: number): SizeComparison {
  const before = Math.max(0, beforeBytes);
  const after = Math.max(0, afterBytes);
  const savedBytes = before - after;
  const changePercent = before > 0 ? Math.round((savedBytes / before) * 1000) / 10 : 0;
  return { beforeBytes: before, afterBytes: after, savedBytes, changePercent, smaller: savedBytes > 0 };
}

/** Renders the size change as a short sentence for the badge. */
export function formatSaved(comparison: SizeComparison): string {
  if (comparison.beforeBytes === 0) return "No source size";
  if (comparison.savedBytes === 0) return "Same size";
  const percent = Math.abs(comparison.changePercent);
  if (comparison.smaller) return `Saved ${percent}%`;
  return `Grew ${percent}%`;
}

/**
 * The quality value handed to the canvas encoder.
 *
 * Lossless WebP has no quality setting, so the browser gets undefined and
 * writes the smallest exact copy it can.
 */
export function qualityForMode(mode: WebpMode, quality: number): number | undefined {
  if (mode === "lossless") return undefined;
  return Math.min(100, Math.max(1, Math.round(quality)));
}

/** WebP keeps an alpha channel in both modes, unlike JPG. */
export function preservesAlpha(mode: WebpMode): boolean {
  void mode;
  return true;
}

/** A short note about what the chosen mode will do to the file. */
export function describeMode(mode: WebpMode, quality: number): string {
  if (mode === "lossless") {
    return "Lossless keeps every pixel exactly and ignores the quality slider.";
  }
  if (quality >= 90) return "A high quality setting keeps most detail in a large file.";
  if (quality <= 55) return "A low quality setting makes a small file with softer edges.";
  return "A balanced setting keeps photos sharp while shrinking the file a lot.";
}
