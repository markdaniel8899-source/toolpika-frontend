/**
 * CSS length unit conversions.
 *
 * Absolute units can be converted with a fixed ratio. Relative units depend on
 * the root font size and the viewport, so those values are part of the options
 * and every conversion goes through the current pixel size of the unit.
 */

export interface UnitContext {
  /** The computed font size of the root element in pixels. */
  rootPx: number;
  /** The viewport width in pixels, used for vw and percent. */
  viewportWidthPx: number;
  /** The viewport height in pixels, used for vh. */
  viewportHeightPx: number;
}

export const DEFAULT_CONTEXT: UnitContext = {
  rootPx: 16,
  viewportWidthPx: 1440,
  viewportHeightPx: 900,
};

export type CssUnit = "px" | "rem" | "em" | "vw" | "vh" | "pt" | "%";

export const CSS_UNITS: readonly CssUnit[] = ["px", "rem", "em", "vw", "vh", "pt", "%"];

/** How many pixels one unit represents in the current context. */
export function unitToPx(unit: CssUnit, context: UnitContext): number {
  switch (unit) {
    case "px":
      return 1;
    case "rem":
    case "em":
      return context.rootPx;
    case "pt":
      return 96 / 72;
    case "vw":
      return context.viewportWidthPx / 100;
    case "vh":
      return context.viewportHeightPx / 100;
    case "%":
      // Percent is relative to the parent. For sizing text and spacing people
      // almost always mean a share of the root size, so that is the baseline.
      return context.rootPx / 100;
    default:
      return 1;
  }
}

/** Converts a value in one unit into the equivalent number of pixels. */
export function toPx(value: number, unit: CssUnit, context: UnitContext): number {
  return value * unitToPx(unit, context);
}

/** Converts a pixel value into the requested unit. */
export function fromPx(pixels: number, unit: CssUnit, context: UnitContext): number {
  return pixels / unitToPx(unit, context);
}

/** Converts directly between two units. */
export function convert(
  value: number,
  from: CssUnit,
  to: CssUnit,
  context: UnitContext,
): number {
  return fromPx(toPx(value, from, context), to, context);
}

/** Rounds a number to a readable number of decimal places. */
export function tidy(value: number, decimals = 3): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/** Formats a value with its unit suffix. */
export function format(value: number, unit: CssUnit): string {
  return `${tidy(value)} ${unit}`;
}

/** A short explanation of what each unit is relative to. */
export function describeUnit(unit: CssUnit, context: UnitContext): string {
  switch (unit) {
    case "px":
      return "A fixed CSS pixel, independent of the root font size.";
    case "rem":
      return `Relative to the root font size, currently ${context.rootPx}px.`;
    case "em":
      return `Relative to the element font size, taken here as ${context.rootPx}px.`;
    case "pt":
      return "A physical point, equal to 1.333 CSS pixels on screen.";
    case "vw":
      return `One hundredth of the viewport width, currently ${context.viewportWidthPx}px.`;
    case "vh":
      return `One hundredth of the viewport height, currently ${context.viewportHeightPx}px.`;
    case "%":
      return `Relative to the parent size, taken here as ${context.rootPx}px.`;
    default:
      return "";
  }
}

export interface FluidInput {
  /** The smallest font size in pixels. */
  minPx: number;
  /** The largest font size in pixels. */
  maxPx: number;
  /** The viewport width where the minimum applies. */
  minViewportPx: number;
  /** The viewport width where the maximum applies. */
  maxViewportPx: number;
}

export interface FluidResult {
  css: string;
  /** The change in pixels of font size per pixel of viewport width. */
  slope: number;
  /** The fixed part of the preferred size in pixels. */
  intercept: number;
  error: string;
}

/**
 * Builds a fluid clamp expression.
 *
 * The preferred size is a straight line between the two viewport widths. A
 * slope of S pixels of font per pixel of viewport becomes S times 100 vw in
 * CSS, and the intercept is the fixed pixel remainder.
 */
export function fluidClamp(input: FluidInput): FluidResult {
  const { minPx, maxPx, minViewportPx, maxViewportPx } = input;
  if (![minPx, maxPx, minViewportPx, maxViewportPx].every(Number.isFinite)) {
    return { css: "", slope: 0, intercept: 0, error: "Enter four numbers to build a clamp." };
  }
  const span = maxViewportPx - minViewportPx;
  if (span <= 0) {
    return { css: "", slope: 0, intercept: 0, error: "The maximum viewport must be larger than the minimum." };
  }
  if (maxPx < minPx) {
    return { css: "", slope: 0, intercept: 0, error: "The maximum size must be at least the minimum size." };
  }
  const slope = (maxPx - minPx) / span;
  const intercept = minPx - slope * minViewportPx;
  const vw = tidy(slope * 100, 4);
  const fixed = tidy(intercept, 2);
  const css = `clamp(${tidy(minPx, 2)}px, calc(${vw}vw ${fixed < 0 ? "-" : "+"} ${Math.abs(fixed)}px), ${tidy(maxPx, 2)}px)`;
  return { css, slope, intercept, error: "" };
}

/** A plain text summary of a conversion for copying or downloading. */
export function conversionReport(
  value: number,
  from: CssUnit,
  to: CssUnit,
  context: UnitContext,
): string {
  const result = convert(value, from, to, context);
  return [
    `${tidy(value)} ${from} = ${tidy(result)} ${to}`,
    `Pixels: ${tidy(toPx(value, from, context))}px`,
    `Root font size: ${context.rootPx}px`,
    `Viewport: ${context.viewportWidthPx} x ${context.viewportHeightPx}px`,
    describeUnit(from, context),
    describeUnit(to, context),
  ].join("\n");
}
