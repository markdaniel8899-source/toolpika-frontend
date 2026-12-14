/**
 * Pure Base64 -> image helpers.
 *
 * The decoder accepts either a full data URL ("data:image/png;base64,....")
 * or a raw Base64 payload, and it detects the real image type from the magic
 * bytes so a mislabelled payload still previews correctly.
 */

export interface ParsedBase64 {
  base64: string;
  declaredMime?: string;
  error?: string;
}

export interface DecodedImage {
  mime: string;
  bytes: Uint8Array;
  byteLength: number;
  base64: string;
}

const DATA_URL_PATTERN = /^data:([^;,]*)(;charset=[^;,]*)?(;base64)?,/iu;

/** Splits a data URL into its MIME type and its Base64 payload. */
export function parseBase64Payload(input: string): ParsedBase64 {
  const trimmed = input.trim();
  if (trimmed.length === 0) return { base64: "", error: "empty" };

  const match = DATA_URL_PATTERN.exec(trimmed);
  if (match) {
    const declaredMime = match[1]?.trim() || undefined;
    const isBase64 = Boolean(match[3]);
    const payload = trimmed.slice(match[0].length).replace(/\s+/gu, "");
    if (!isBase64) {
      return { base64: payload, declaredMime, error: "notBase64" };
    }
    return { base64: payload, declaredMime };
  }

  // A raw payload may still carry a trailing file name or MIME annotation.
  const cleaned = trimmed.replace(/\s+/gu, "");
  if (!/^[A-Za-z0-9+/=]+$/u.test(cleaned)) {
    return { base64: "", error: "invalid" };
  }
  return { base64: cleaned };
}

/** Turns a Base64 payload into bytes, rejecting malformed input. */
export function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const cleaned = base64.replace(/\s+/gu, "");
  const binary = atob(cleaned);
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

/** Detects an image type from the leading magic bytes. */
export function detectImageMime(bytes: Uint8Array): string | null {
  if (bytes.length < 4) return null;

  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return "image/gif";
  }
  if (
    bytes[0] === 0x42 &&
    bytes[1] === 0x4d &&
    bytes[2] === 0x00 &&
    bytes[3] === 0x00
  ) {
    return "image/bmp";
  }
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  if (
    bytes[0] === 0x00 &&
    bytes[1] === 0x00 &&
    bytes[2] === 0x01 &&
    bytes[3] === 0x00
  ) {
    return "image/x-icon";
  }
  if (bytes.length >= 12) {
    const brand = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
    if (brand === "ftyp") {
      const sub = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
      if (sub.startsWith("avif") || sub.startsWith("avis")) return "image/avif";
      if (sub.startsWith("heic") || sub.startsWith("heix") || sub.startsWith("mif1")) {
        return "image/heic";
      }
    }
  }
  if (bytes[0] === 0x3c) return "image/svg+xml";
  return null;
}

/** Reads the intrinsic pixel size of a decoded image, when the browser can. */
export function readImageSize(bytes: Uint8Array<ArrayBuffer>, mime: string): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    if (typeof document === "undefined" || mime === "image/svg+xml") {
      resolve(null);
      return;
    }
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
      URL.revokeObjectURL(url);
    };
    image.onerror = () => {
      resolve(null);
      URL.revokeObjectURL(url);
    };
    image.src = url;
  });
}

/**
 * Re-encodes a decoded image into another raster format with a canvas.
 *
 * The canvas is drawn at the natural pixel size of the source, so the export
 * keeps the original resolution. It returns null when the browser cannot
 * rasterise the image, which happens for a few SVG payloads.
 */
export function reencodeImage(
  sourceUrl: string,
  mime: "image/png" | "image/webp",
  quality?: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    if (typeof document === "undefined") {
      resolve(null);
      return;
    }
    const image = new Image();
    image.onload = () => {
      try {
        const width = image.naturalWidth || image.width;
        const height = image.naturalHeight || image.height;
        if (!width || !height) {
          resolve(null);
          return;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) {
          resolve(null);
          return;
        }
        context.drawImage(image, 0, 0, width, height);
        canvas.toBlob(
          (blob) => resolve(blob),
          mime,
          mime === "image/webp" ? (quality ?? 0.92) : undefined,
        );
      } catch {
        resolve(null);
      }
    };
    image.onerror = () => resolve(null);
    image.src = sourceUrl;
  });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function extensionForMime(mime: string): string {
  const map: Record<string, string> = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/gif": "gif",
    "image/webp": "webp",
    "image/bmp": "bmp",
    "image/x-icon": "ico",
    "image/avif": "avif",
    "image/heic": "heic",
    "image/svg+xml": "svg",
  };
  return map[mime] ?? "png";
}
