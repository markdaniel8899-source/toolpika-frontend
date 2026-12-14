/**
 * Pure helpers for the image border adder.
 *
 * The canvas work happens in the workspace component. The frame geometry, the
 * social presets and the colour helpers live here so they can be tested
 * without a browser.
 */

export type FrameStyle = "solid" | "gradient" | "blur";

export interface SocialPreset {
  id: string;
  label: string;
  /** Target width in pixels. Zero means "keep the source size". */
  width: number;
  /** Target height in pixels. Zero means "keep the source size". */
  height: number;
  /** Human readable ratio, for example 4:5. */
  ratio: string;
}

export const SOCIAL_PRESETS: readonly SocialPreset[] = [
  { id: "square", label: "Instagram 1:1", width: 1080, height: 1080, ratio: "1:1" },
  { id: "portrait", label: "Portrait 4:5", width: 1080, height: 1350, ratio: "4:5" },
  { id: "story", label: "Story 9:16", width: 1080, height: 1920, ratio: "9:16" },
  { id: "wide", label: "X and YouTube 16:9", width: 1600, height: 900, ratio: "16:9" },
  { id: "source", label: "Source size", width: 0, height: 0, ratio: "source" },
];

export const MIN_BORDER = 0;
export const MAX_BORDER = 400;
export const MIN_PADDING = 0;
export const MAX_PADDING = 200;
export const MIN_RADIUS = 0;
export const MAX_RADIUS = 400;

export interface FrameSize {
  width: number;
  height: number;
}

/** Keeps a border width inside the range the workspace accepts. */
export function clampBorder(value: number): number {
  if (!Number.isFinite(value)) return MIN_BORDER;
  return Math.min(MAX_BORDER, Math.max(MIN_BORDER, Math.round(value)));
}

/** Keeps a padding value inside the range the workspace accepts. */
export function clampPadding(value: number): number {
  if (!Number.isFinite(value)) return MIN_PADDING;
  return Math.min(MAX_PADDING, Math.max(MIN_PADDING, Math.round(value)));
}

/** Keeps a corner radius inside the range the workspace accepts. */
export function clampRadius(value: number): number {
  if (!Number.isFinite(value)) return MIN_RADIUS;
  return Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, Math.round(value)));
}

/**
 * The size of the finished picture.
 *
 * A social preset fixes the canvas, and the picture is scaled down so it fits
 * inside the frame. Without a preset the canvas grows by the frame and the
 * padding around the picture.
 */
export function frameSize(
  preset: SocialPreset,
  source: FrameSize,
  border: number,
  padding: number,
): FrameSize {
  const width = Math.max(1, Math.round(source.width));
  const height = Math.max(1, Math.round(source.height));
  const safeBorder = clampBorder(border);
  const safePadding = clampPadding(padding);

  if (preset.width > 0 && preset.height > 0) {
    return { width: preset.width, height: preset.height };
  }

  return {
    width: width + safeBorder * 2 + safePadding * 2,
    height: height + safeBorder * 2 + safePadding * 2,
  };
}

/**
 * The rectangle the picture occupies inside the finished canvas.
 *
 * The picture keeps its own aspect ratio and is centred in the free space.
 */
export function pictureRect(
  canvas: FrameSize,
  source: FrameSize,
  border: number,
  padding: number,
): { x: number; y: number; width: number; height: number } {
  const safeBorder = clampBorder(border);
  const safePadding = clampPadding(padding);
  const innerWidth = Math.max(1, canvas.width - safeBorder * 2 - safePadding * 2);
  const innerHeight = Math.max(1, canvas.height - safeBorder * 2 - safePadding * 2);
  const sourceWidth = Math.max(1, source.width);
  const sourceHeight = Math.max(1, source.height);
  const scale = Math.min(innerWidth / sourceWidth, innerHeight / sourceHeight);
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  return {
    x: safeBorder + safePadding + Math.round((innerWidth - width) / 2),
    y: safeBorder + safePadding + Math.round((innerHeight - height) / 2),
    width,
    height,
  };
}

/** Parses a six digit hex colour into its red, green and blue channels. */
export function parseHexColor(hex: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{6})$/iu.exec(hex.trim());
  if (!match) return null;
  const value = Number.parseInt(match[1], 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

/** Builds the CSS gradient used by the gradient frame style. */
export function gradientCss(from: string, to: string, angle: number): string {
  const safeAngle = ((Math.round(angle) % 360) + 360) % 360;
  return `linear-gradient(${safeAngle}deg, ${from}, ${to})`;
}

/** A short note about what the chosen frame style does. */
export function describeStyle(style: FrameStyle): string {
  if (style === "solid") return "A flat colour frame with a crisp inner edge.";
  if (style === "gradient") return "A two colour gradient that runs across the frame.";
  return "A blurred copy of the picture, softened and darkened behind the frame.";
}
