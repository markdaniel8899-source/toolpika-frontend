/**
 * Pure helpers for the WebP to JPG converter.
 *
 * The canvas work happens in the workspace component. Everything that can be
 * decided without a browser - how the quality slider is banded and how the
 * size change is described - lives here so it can be tested directly.
 */

export const DEFAULT_JPEG_QUALITY = 82;

/** JPEG has no alpha channel, so a transparent source needs a solid backdrop. */
export const DEFAULT_BACKGROUND = "#ffffff";

export type QualityBand = "compact" | "balanced" | "high";

/**
 * Bands the quality slider into the three choices a person actually makes:
 * a small file, a balanced file, or a near-lossless file.
 */
export function qualityBand(quality: number): QualityBand {
  if (quality <= 55) return "compact";
  if (quality <= 88) return "balanced";
  return "high";
}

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
