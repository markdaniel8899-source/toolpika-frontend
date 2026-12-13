/**
 * Reads pixel dimensions and embedded resolution tags, then checks whether an
 * image can fill a chosen print size at a chosen DPI. All parsing is local.
 */

import { createSamplePngFile } from "./sample-graphic";

export interface PrintInfo {
  kind: "png" | "jpeg" | "webp" | "avif" | "unknown";
  width: number;
  height: number;
  dpi: number | null;
  dpiSource: string;
  note: string;
}

export interface ReportRow {
  label: string;
  value: string;
  ok?: boolean;
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  const limit = Math.min(bytes.length, Math.max(start, end));
  let out = "";
  for (let index = start; index < limit; index += 1) {
    const code = bytes[index] ?? 0;
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out.trim();
}

function u16(bytes: Uint8Array, at: number): number {
  if (at + 2 > bytes.length) return 0;
  return ((bytes[at] ?? 0) << 8) | (bytes[at + 1] ?? 0);
}

function u32(bytes: Uint8Array, at: number): number {
  if (at + 4 > bytes.length) return 0;
  return ((bytes[at] ?? 0) * 0x1000000) + ((bytes[at + 1] ?? 0) << 16) + ((bytes[at + 2] ?? 0) << 8) + (bytes[at + 3] ?? 0);
}

function u32le(bytes: Uint8Array, at: number): number {
  if (at + 4 > bytes.length) return 0;
  return (bytes[at] ?? 0) | ((bytes[at + 1] ?? 0) << 8) | ((bytes[at + 2] ?? 0) << 16) | ((bytes[at + 3] ?? 0) * 0x1000000);
}

/** Pull X/Y resolution from a TIFF block carried by EXIF. */
function tiffDpi(tiff: Uint8Array): number | null {
  if (tiff.length < 8) return null;
  const little = ascii(tiff, 0, 2) === "II";
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const read16 = (at: number) => view.getUint16(at, little);
  const read32 = (at: number) => view.getUint32(at, little);
  if (read16(2) !== 42) return null;
  const ifd = read32(4);
  if (ifd + 2 > tiff.length) return null;
  const count = read16(ifd);
  let x = 0;
  let y = 0;
  let unit = 0;
  for (let index = 0; index < Math.min(count, 100); index += 1) {
    const entry = ifd + 2 + index * 12;
    if (entry + 12 > tiff.length) break;
    const tag = read16(entry);
    const type = read16(entry + 2);
    const total = read32(entry + 4);
    if ((type === 5 || type === 10) && total === 1) {
      const at = entry + 8;
      if (at + 8 > tiff.length) continue;
      const numerator = read32(at);
      const denominator = read32(at + 4);
      const value = denominator ? numerator / denominator : 0;
      if (tag === 0x011a) x = value;
      if (tag === 0x011b) y = value;
    } else if (type === 3 && total === 1) {
      const value = read16(entry + 8);
      if (tag === 0x0128) unit = value;
    }
  }
  if (x <= 0) return null;
  const scale = unit === 3 ? 2.54 : 1;
  return Math.round((Math.max(x, y) || x) * scale);
}

export function inspectPrint(bytes: Uint8Array, decoded?: { width: number; height: number }): PrintInfo {
  let width = decoded?.width ?? 0;
  let height = decoded?.height ?? 0;
  let dpi: number | null = null;
  let dpiSource = "Not tagged";
  let kind: PrintInfo["kind"] = "unknown";

  if (bytes[0] === 0x89 && ascii(bytes, 1, 4) === "PNG") {
    kind = "png";
    let position = 8;
    while (position + 12 <= bytes.length) {
      const length = u32(bytes, position);
      const type = ascii(bytes, position + 4, position + 8);
      if (length > bytes.length || position + 12 + length > bytes.length) break;
      if (type === "IHDR" && length >= 8) {
        width = u32(bytes, position + 8);
        height = u32(bytes, position + 12);
      } else if (type === "pHYs" && length >= 9) {
        const x = u32(bytes, position + 8);
        const y = u32(bytes, position + 12);
        const unit = bytes[position + 16] ?? 0;
        if (unit === 1 && x > 0) {
          dpi = Math.round(x * 0.0254);
          dpiSource = "PNG pHYs";
          if (Math.abs(y - x) > 20) dpiSource = "PNG pHYs (X and Y differ)";
        }
      }
      position += length + 12;
      if (type === "IEND") break;
    }
  } else if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    kind = "jpeg";
    let position = 2;
    while (position + 4 <= bytes.length) {
      if (bytes[position] !== 0xff) { position += 1; continue; }
      while (bytes[position] === 0xff) position += 1;
      const marker = bytes[position] ?? 0;
      position += 1;
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (position + 2 > bytes.length) break;
      const length = u16(bytes, position);
      if (length < 2) break;
      const payload = position + 2;
      const end = Math.min(bytes.length, position + length);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc && length >= 7) {
        height = u16(bytes, payload + 1);
        width = u16(bytes, payload + 3);
      } else if (marker === 0xe0 && ascii(bytes, payload, payload + 5) === "JFIF" && length >= 12) {
        const units = bytes[payload + 7] ?? 0;
        const density = u16(bytes, payload + 8);
        if (density > 0 && (units === 1 || units === 2)) {
          dpi = Math.round(units === 2 ? density * 2.54 : density);
          dpiSource = "JPEG JFIF";
        }
      } else if (marker === 0xe1 && ascii(bytes, payload, payload + 6) === "Exif") {
        const found = tiffDpi(bytes.subarray(payload + 6, end));
        if (found && (dpi === null || dpiSource === "Not tagged")) {
          dpi = found;
          dpiSource = "JPEG Exif";
        }
      }
      position += length;
    }
  } else if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") {
    kind = "webp";
    let position = 12;
    while (position + 8 <= bytes.length) {
      const type = ascii(bytes, position, position + 4);
      const length = u32le(bytes, position + 4);
      const start = position + 8;
      const end = Math.min(bytes.length, start + length);
      if (type === "VP8X" && length >= 10) {
        width = 1 + (bytes[start + 4] ?? 0) + ((bytes[start + 5] ?? 0) << 8) + ((bytes[start + 6] ?? 0) << 16);
        height = 1 + (bytes[start + 7] ?? 0) + ((bytes[start + 8] ?? 0) << 8) + ((bytes[start + 9] ?? 0) << 16);
      } else if (type === "EXIF") {
        const found = tiffDpi(bytes.subarray(start, end));
        if (found) {
          dpi = found;
          dpiSource = "WebP EXIF";
        }
      }
      position = end + (length % 2);
    }
  } else if (ascii(bytes, 4, 8) === "ftyp") {
    kind = "avif";
    const text = new TextDecoder().decode(bytes.subarray(0, Math.min(bytes.length, 4000)));
    const at = text.indexOf("ispe");
    if (at >= 0 && at + 20 <= bytes.length) {
      width = u32(bytes, at + 8);
      height = u32(bytes, at + 12);
    }
    dpiSource = "AVIF has no DPI tag";
  }

  const note = dpi === null
    ? "No resolution tag was found. Print size is estimated at the target DPI you choose."
    : `Resolution read from ${dpiSource}. A tagged DPI is a printing hint, not a change in pixel count.`;

  return { kind, width: Math.max(0, width), height: Math.max(0, height), dpi, dpiSource, note };
}

export function reportRows(info: PrintInfo, targetDpi: number, printWidth: number, printHeight: number): ReportRow[] {
  const effectiveDpi = info.dpi ?? targetDpi;
  const physicalWidth = info.width / effectiveDpi;
  const physicalHeight = info.height / effectiveDpi;
  const maxWidth = info.width / targetDpi;
  const maxHeight = info.height / targetDpi;
  const neededWidth = Math.ceil(targetDpi * printWidth);
  const neededHeight = Math.ceil(targetDpi * printHeight);
  const actualDpi = printWidth > 0 ? info.width / printWidth : 0;
  const fits = info.width >= neededWidth && info.height >= neededHeight;

  return [
    { label: "Pixel dimensions", value: `${info.width} x ${info.height} px` },
    { label: "Tagged DPI", value: info.dpi ? `${info.dpi} DPI (${info.dpiSource})` : "Not tagged" },
    { label: "Print size at tagged DPI", value: `${physicalWidth.toFixed(2)} x ${physicalHeight.toFixed(2)} in` },
    { label: "Print size in mm", value: `${(physicalWidth * 25.4).toFixed(0)} x ${(physicalHeight * 25.4).toFixed(0)} mm` },
    { label: `Max print size at ${targetDpi} DPI`, value: `${maxWidth.toFixed(2)} x ${maxHeight.toFixed(2)} in` },
    { label: `Pixels needed for ${printWidth.toFixed(2)} x ${printHeight.toFixed(2)} in`, value: `${neededWidth} x ${neededHeight} px` },
    { label: "Effective DPI at chosen size", value: `${Math.round(actualDpi)} DPI`, ok: actualDpi >= targetDpi },
    { label: `Meets ${targetDpi} DPI at chosen size`, value: fits ? "Pass" : "Below target", ok: fits },
  ];
}

/** A4 at 300 DPI, so the sample passes the default print check. */
export const SAMPLE_PRINT_PIXELS = { width: 2481, height: 3507 };

export async function createSampleDpiPng(): Promise<File> {
  return createSamplePngFile(300, "toolpika-300dpi-sample.png", SAMPLE_PRINT_PIXELS.width, SAMPLE_PRINT_PIXELS.height);
}

export const PAPER_SIZES = [
  { key: "a4", label: "A4", width: 8.27, height: 11.69 },
  { key: "letter", label: "Letter", width: 8.5, height: 11 },
  { key: "4x6", label: "4 x 6 in", width: 4, height: 6 },
  { key: "5x7", label: "5 x 7 in", width: 5, height: 7 },
  { key: "8x10", label: "8 x 10 in", width: 8, height: 10 },
];
