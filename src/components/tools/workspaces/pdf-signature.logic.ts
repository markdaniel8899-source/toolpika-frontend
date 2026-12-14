/**
 * Pure helpers for the PDF signature tool.
 *
 * The canvas work and the pdf-lib call happen in the workspace component.
 * The placement maths and the PNG checks live here so they can be tested
 * without a browser.
 */

/** A signature drawn by hand, typed as text, or uploaded as a PNG. */
export type SignatureMode = "draw" | "type" | "upload";

export interface Placement {
  /** Horizontal position as a fraction of the page width, from 0 to 1. */
  x: number;
  /** Vertical position as a fraction of the page height, from 0 to 1. */
  y: number;
}

/** A signature box placed on a page, in PDF points. */
export interface SignatureBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export const MIN_SIGNATURE_WIDTH = 40;
export const MAX_SIGNATURE_WIDTH = 600;
export const DEFAULT_SIGNATURE_WIDTH = 160;

/** Keeps a placement inside the page. */
export function clampPlacement(placement: Placement): Placement {
  return {
    x: Math.min(1, Math.max(0, placement.x)),
    y: Math.min(1, Math.max(0, placement.y)),
  };
}

/** Keeps a signature width inside the range the workspace accepts. */
export function clampSignatureWidth(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SIGNATURE_WIDTH;
  return Math.min(MAX_SIGNATURE_WIDTH, Math.max(MIN_SIGNATURE_WIDTH, Math.round(value)));
}

/**
 * Turns a relative placement into PDF points.
 *
 * PDF coordinates start at the bottom left of the page, so the vertical
 * position is flipped on the way in.
 */
export function placementToBox(
  placement: Placement,
  pageWidth: number,
  pageHeight: number,
  signatureWidth: number,
  signatureHeight: number,
): SignatureBox {
  const safe = clampPlacement(placement);
  const width = Math.min(pageWidth, clampSignatureWidth(signatureWidth));
  const height = Math.min(pageHeight, Math.max(1, signatureHeight));
  return {
    x: Math.round(safe.x * pageWidth - width / 2),
    y: Math.round((1 - safe.y) * pageHeight - height / 2),
    width: Math.round(width),
    height: Math.round(height),
  };
}

/**
 * Checks whether a PNG carries an alpha channel.
 *
 * A signature pasted onto a PDF needs transparency, otherwise it arrives as a
 * white rectangle over the page.
 */
export function hasAlphaChannel(bytes: Uint8Array): boolean {
  if (bytes.length < 26) return false;
  // The IHDR chunk starts at byte 8 and its colour type sits at byte 25.
  const colorType = bytes[25];
  return colorType === 4 || colorType === 6;
}

/** True when the bytes start with the PNG signature. */
export function isPng(bytes: Uint8Array): boolean {
  if (bytes.length < 8) return false;
  return (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  );
}

/** The default size of a typed signature, in pixels. */
export function typedSignatureSize(text: string): { width: number; height: number } {
  const length = text.trim().length;
  return {
    width: Math.max(120, Math.min(640, length * 34 + 40)),
    height: 120,
  };
}

/** A short note about what the chosen signature mode produces. */
export function describeMode(mode: SignatureMode): string {
  if (mode === "draw") return "Draw with a mouse, finger or stylus on the pad.";
  if (mode === "type") return "Type a name and pick a cursive style.";
  return "Upload a PNG with a transparent background.";
}
