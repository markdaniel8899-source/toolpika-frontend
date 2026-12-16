/**
 * Pure helpers for the PDF cropper.
 *
 * The canvas work and the pdf-lib call happen in the workspace component.
 * The box maths and the trim scan live here so they can be tested without a
 * browser.
 */

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CropPreset {
  id: string;
  label: string;
  /** Target width in PDF points. Zero means "no preset". */
  width: number;
  /** Target height in PDF points. Zero means "no preset". */
  height: number;
  unit: string;
}

export const CROP_PRESETS: readonly CropPreset[] = [
  { id: "none", label: "Freeform", width: 0, height: 0, unit: "pt" },
  { id: "trim", label: "Auto-Trim White Space", width: 0, height: 0, unit: "pt" },
  { id: "a4", label: "A4", width: 595, height: 842, unit: "pt" },
  { id: "letter", label: "US Letter", width: 612, height: 792, unit: "pt" },
  { id: "kindle", label: "Kindle", width: 560, height: 800, unit: "pt" },
];

export const MIN_BOX_SIZE = 10;

/** Keeps a crop box inside the page and never smaller than the minimum. */
export function clampBox(box: Box, pageWidth: number, pageHeight: number): Box {
  const width = Math.min(pageWidth, Math.max(MIN_BOX_SIZE, box.width));
  const height = Math.min(pageHeight, Math.max(MIN_BOX_SIZE, box.height));
  return {
    x: Math.min(Math.max(0, box.x), Math.max(0, pageWidth - width)),
    y: Math.min(Math.max(0, box.y), Math.max(0, pageHeight - height)),
    width,
    height,
  };
}

/**
 * Converts a box from the top-left origin used on screen into the
 * bottom-left origin that PDF uses.
 */
export function boxToPdfPoints(box: Box, pageWidth: number, pageHeight: number): Box {
  return {
    x: Math.round(box.x),
    y: Math.round(pageHeight - box.y - box.height),
    width: Math.round(box.width),
    height: Math.round(box.height),
  };
}

/** Converts a PDF point box back into screen coordinates. */
export function boxFromPdfPoints(box: Box, pageWidth: number, pageHeight: number): Box {
  return {
    x: box.x,
    y: pageHeight - box.y - box.height,
    width: box.width,
    height: box.height,
  };
}

/**
 * Finds the edges of the content on a rendered page.
 *
 * The scan looks for the first and last row and column that are not white.
 * It returns null when the page is completely blank, because there is nothing
 * sensible to trim in that case.
 */
export function trimContentBox(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  threshold = 244,
): Box | null {
  if (!pixels || width < 1 || height < 1) return null;

  let top = -1;
  let bottom = -1;
  let left = -1;
  let right = -1;

  const isInk = (offset: number) => {
    const r = pixels[offset];
    const g = pixels[offset + 1];
    const b = pixels[offset + 2];
    const alpha = pixels[offset + 3];
    if (alpha < 16) return false;
    // Compare against white using the usual luminance weights.
    return (0.299 * r + 0.587 * g + 0.114 * b) < threshold;
  };

  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * width * 4;
    let rowHasInk = false;
    let firstInk = -1;
    let lastInk = -1;
    for (let x = 0; x < width; x += 1) {
      if (isInk(rowOffset + x * 4)) {
        rowHasInk = true;
        if (firstInk === -1) firstInk = x;
        lastInk = x;
      }
    }
    if (!rowHasInk) continue;
    if (top === -1) top = y;
    bottom = y;
    if (left === -1 || firstInk < left) left = firstInk;
    if (right === -1 || lastInk > right) right = lastInk;
  }

  if (top === -1 || left === -1) return null;

  return {
    x: left,
    y: top,
    width: Math.max(1, right - left + 1),
    height: Math.max(1, bottom - top + 1),
  };
}

/** A short note about what the chosen preset does. */
export function describePreset(preset: CropPreset): string {
  if (preset.width === 0) return "Keep the page size and crop the edges by hand.";
  return `Resize the cropped page to ${preset.width} by ${preset.height} ${preset.unit}.`;
}
