/**
 * Pure colour maths for the colour blindness simulator.
 *
 * The matrices are the classic Machado-style approximations used by the
 * widely shared web simulators: each one describes how a missing or shifted
 * cone changes the way a colour reaches the eye.
 *
 * The pixel work runs on a canvas in the workspace component. The matrices
 * and the maths live here so they can be tested without a browser.
 */

export type VisionType =
  | "protanopia"
  | "deuteranopia"
  | "tritanopia"
  | "achromatopsia";

export interface VisionPreset {
  id: VisionType;
  label: string;
  /** How the condition is named in plain language. */
  summary: string;
  /** Roughly how common the condition is in the population. */
  prevalence: string;
}

export const VISION_PRESETS: readonly VisionPreset[] = [
  {
    id: "protanopia",
    label: "Protanopia",
    summary: "Red cones are missing, so red looks very dark and greens shift towards yellow.",
    prevalence: "About 1 in 100 men and 1 in 200 women.",
  },
  {
    id: "deuteranopia",
    label: "Deuteranopia",
    summary: "Green cones are missing, so red and green become hard to tell apart.",
    prevalence: "The most common form, about 1 in 12 men.",
  },
  {
    id: "tritanopia",
    label: "Tritanopia",
    summary: "Blue cones are missing, so blue and green swap places and pink turns green.",
    prevalence: "The rarest form, about 1 in 10,000 people.",
  },
  {
    id: "achromatopsia",
    label: "Achromatopsia",
    summary: "No colour is perceived at all, so the whole picture turns to shades of grey.",
    prevalence: "Very rare, roughly 1 in 30,000 people.",
  },
];

/** Row major 3 by 3 colour matrices. */
export const COLOR_MATRICES: Record<VisionType, readonly number[]> = {
  protanopia: [
    0.567, 0.433, 0,
    0.558, 0.442, 0,
    0, 0.242, 0.758,
  ],
  deuteranopia: [
    0.625, 0.375, 0,
    0.7, 0.3, 0,
    0, 0.3, 0.7,
  ],
  tritanopia: [
    0.95, 0.05, 0,
    0, 0.433, 0.567,
    0, 0.475, 0.525,
  ],
  achromatopsia: [
    0.299, 0.587, 0.114,
    0.299, 0.587, 0.114,
    0.299, 0.587, 0.114,
  ],
};

/**
 * Applies a 3 by 3 matrix to one colour.
 *
 * The channels are clamped, because a matrix can push a value outside the
 * 0 to 255 range and the canvas would wrap around instead of saturating.
 */
export function applyMatrix(
  matrix: readonly number[],
  r: number,
  g: number,
  b: number,
): [number, number, number] {
  const clampChannel = (value: number) => Math.min(255, Math.max(0, Math.round(value)));
  return [
    clampChannel(matrix[0] * r + matrix[1] * g + matrix[2] * b),
    clampChannel(matrix[3] * r + matrix[4] * g + matrix[5] * b),
    clampChannel(matrix[6] * r + matrix[7] * g + matrix[8] * b),
  ];
}

/**
 * Applies a matrix to a whole RGBA pixel buffer.
 *
 * The alpha channel is copied through untouched, so a transparent picture
 * stays transparent.
 */
export function simulatePixels(
  pixels: Uint8ClampedArray,
  matrix: readonly number[],
): Uint8ClampedArray {
  const result = new Uint8ClampedArray(pixels.length);
  for (let index = 0; index + 3 < pixels.length; index += 4) {
    const [r, g, b] = applyMatrix(matrix, pixels[index], pixels[index + 1], pixels[index + 2]);
    result[index] = r;
    result[index + 1] = g;
    result[index + 2] = b;
    result[index + 3] = pixels[index + 3];
  }
  return result;
}

/** Builds the SVG filter markup that renders the same matrix in a browser. */
export function svgFilterMarkup(id: string, matrix: readonly number[]): string {
  const values = matrix.map((value) => Number(value.toFixed(4))).join(" ");
  return `<filter id="${id}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${values}"/></filter>`;
}

/** The preset description for a condition, with a safe fallback. */
export function describeVision(type: VisionType): string {
  return VISION_PRESETS.find((preset) => preset.id === type)?.summary ?? "";
}
