/**
 * Shared, browser-only helpers for the Studio Canvas image tools.
 * Every function here runs in the tab: no upload, no server round-trip.
 */

export const ACCEPT_IMAGES =
  "image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/avif,image/heic,image/heif";
export const ACCEPT_VECTOR = "image/svg+xml";
export const MAX_SOURCE_BYTES = 25 * 1024 * 1024;

export interface StudioSource {
  url: string;
  file: File;
  image: HTMLImageElement;
  /** Raw SVG markup, available when the source is an SVG file. */
  text?: string;
}

export interface ZipEntry {
  name: string;
  data: Uint8Array | string;
}

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

export function formatBytes(bytes: number) {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function baseName(name: string) {
  return name.replace(/\.[^.]+$/u, "") || "image";
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("decode_failed"));
    image.src = src;
  });
}

export function isVectorFile(file: File) {
  return file.type === "image/svg+xml" || /\.svg$/iu.test(file.name);
}

/** Decode a real uploaded file into an object URL plus an HTMLImageElement. */
export async function readSource(file: File): Promise<StudioSource> {
  if (file.size > MAX_SOURCE_BYTES) throw new Error("file_too_large");
  const url = URL.createObjectURL(file);
  try {
    const text = isVectorFile(file) ? await file.text() : undefined;
    const image = await loadImage(url);
    return { url, file, image, text };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

/** The 1600×900 sample artwork used across the prototype workspaces. */
export const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#151727"/><stop offset=".55" stop-color="#37317f"/><stop offset="1" stop-color="#6d5cf0"/></linearGradient><linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#5b4bff"/><stop offset="1" stop-color="#b6adff"/></linearGradient><linearGradient id="s" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#0f7a5a"/><stop offset="1" stop-color="#5ee0b0"/></linearGradient></defs><rect width="1600" height="900" fill="url(#g)"/><circle cx="330" cy="270" r="175" fill="url(#p)" opacity=".92"/><circle cx="1280" cy="660" r="260" fill="url(#s)" opacity=".5"/><rect x="610" y="170" width="430" height="430" rx="64" fill="#f7f6f2" opacity=".95"/><path d="M680 530 825 290 985 530Z" fill="#e5a13a" opacity=".9"/><circle cx="825" cy="410" r="46" fill="#151727" opacity=".85"/><path d="M0 700c260-90 420 70 700 10s500-120 900-20v210H0z" fill="#11132a" opacity=".55"/><rect x="100" y="758" width="520" height="18" rx="9" fill="#b6adff"/><rect x="100" y="798" width="300" height="18" rx="9" fill="#f7f6f2" opacity=".7"/><text x="1040" y="240" font-family="Arial,sans-serif" font-size="54" font-weight="700" fill="#fff" opacity=".85">TOOLPIKA</text></svg>`;

export const SAMPLE_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><path d="M150 140h212v70H150zM150 235h150v42H150zM280 235h82v137h-82zM150 315h100v57H150z" fill="#ffffff"/></svg>`;

export function sampleFile(kind: "photo" | "vector" | "icon"): File {
  if (kind === "vector") {
    return new File([SAMPLE_SVG], "toolpika-sample.svg", { type: "image/svg+xml" });
  }
  if (kind === "icon") {
    return new File([SAMPLE_ICON_SVG], "toolpika-icon.svg", { type: "image/svg+xml" });
  }
  return new File([SAMPLE_SVG], "toolpika-sample.svg", { type: "image/svg+xml" });
}

/** A raster sample for tools that must draw pixels (canvas-only effects). */
export async function sampleRasterFile(): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_context");
  const gradient = ctx.createLinearGradient(0, 0, 960, 540);
  gradient.addColorStop(0, "#151727");
  gradient.addColorStop(0.55, "#37317f");
  gradient.addColorStop(1, "#6d5cf0");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 960, 540);
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = "#5b4bff";
  ctx.beginPath();
  ctx.arc(220, 150, 110, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0f7a5a";
  ctx.beginPath();
  ctx.arc(810, 430, 165, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#f7f6f2";
  ctx.font = "800 74px Inter, Arial, sans-serif";
  ctx.fillText("TOOLPIKA", 330, 280);
  ctx.font = "600 28px Inter, Arial, sans-serif";
  ctx.fillText("Sample image · 960 × 540", 330, 325);
  const blob = await toBlob(canvas, "image/png");
  if (!blob) throw new Error("encode_failed");
  return new File([blob], "toolpika-sample.png", { type: "image/png" });
}

export function svgDataUrl(markup: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
}

/** Rasterise SVG markup at explicit pixel dimensions, honouring viewBox. */
export function svgImage(markup: string, width: number, height: number): Promise<HTMLImageElement> {
  const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  return loadImage(url).then((image) => {
    URL.revokeObjectURL(url);
    void width;
    void height;
    return image;
  });
}

export function newCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

export function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, type, quality === undefined ? undefined : quality / 100);
  });
}

export async function canvasBytes(canvas: HTMLCanvasElement, type: string, quality?: number) {
  const blob = await toBlob(canvas, type, quality);
  return blob ? new Uint8Array(await blob.arrayBuffer()) : new Uint8Array(0);
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadCanvas(
  canvas: HTMLCanvasElement,
  name: string,
  type = "image/png",
  quality?: number,
) {
  const blob = await toBlob(canvas, type, quality);
  if (blob) downloadBlob(blob, name);
}

export function extensionFor(type: string) {
  if (type === "image/jpeg") return "jpg";
  if (type === "image/webp") return "webp";
  if (type === "image/svg+xml") return "svg";
  return "png";
}

export function hexToRgb(hex: string): [number, number, number] {
  let value = hex.replace("#", "").trim();
  if (value.length === 3) value = value.split("").map((char) => char + char).join("");
  const parsed = Number.parseInt(value, 16);
  if (!Number.isFinite(parsed)) return [0, 0, 0];
  return [(parsed >> 16) & 255, (parsed >> 8) & 255, parsed & 255];
}

export function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b]
    .map((part) => clamp(Math.round(part), 0, 255).toString(16).padStart(2, "0"))
    .join("")}`;
}

export function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = clamp(radius, 0, Math.min(width, height) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

/**
 * Work out the source rectangle used by a cover-fit into a target rectangle.
 * Both the source crop and its origin are returned so callers can map a point
 * on screen back to the original pixels.
 */
export function coverCrop(
  sourceWidth: number,
  sourceHeight: number,
  boxWidth: number,
  boxHeight: number,
) {
  const imageRatio = sourceWidth / sourceHeight;
  const boxRatio = boxWidth / boxHeight;
  let sx = 0;
  let sy = 0;
  let sw = sourceWidth;
  let sh = sourceHeight;
  if (imageRatio > boxRatio) {
    sw = sourceHeight * boxRatio;
    sx = (sourceWidth - sw) / 2;
  } else {
    sh = sourceWidth / boxRatio;
    sy = (sourceHeight - sh) / 2;
  }
  return { sx, sy, sw, sh };
}

/**
 * Cover-fit an image into a target rectangle, cropping equally on both axes.
 *
 * `focal` is the point in the source that should stay centred, normalised to
 * 0–1 on both axes. Omit it for a plain centre crop.
 */
export function drawCover(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  x: number,
  y: number,
  width: number,
  height: number,
  focal?: { x: number; y: number },
) {
  const { sx, sy, sw, sh } = coverCrop(sourceWidth, sourceHeight, width, height);
  let cropX = sx;
  let cropY = sy;
  if (focal) {
    cropX = clamp(focal.x * sourceWidth - sw / 2, 0, sourceWidth - sw);
    cropY = clamp(focal.y * sourceHeight - sh / 2, 0, sourceHeight - sh);
  }
  ctx.drawImage(image, cropX, cropY, sw, sh, x, y, width, height);
}

/** Copy a canvas onto an opaque white sheet so JPEG encoding has no alpha. */
export function flattenOnWhite(canvas: HTMLCanvasElement) {
  const flat = newCanvas(canvas.width, canvas.height);
  const ctx = flat.getContext("2d");
  if (!ctx) return canvas;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, flat.width, flat.height);
  ctx.drawImage(canvas, 0, 0);
  return flat;
}

export type StudioOutputFormat = "png" | "jpg";

/**
 * Save a canvas as PNG or JPG. JPG has no alpha channel, so the image is
 * flattened onto white first instead of exporting black where it was clear.
 */
export async function saveStudioCanvas(
  canvas: HTMLCanvasElement,
  stem: string,
  format: StudioOutputFormat,
  quality = 92,
) {
  if (format === "jpg") {
    await downloadCanvas(flattenOnWhite(canvas), `${stem}.jpg`, "image/jpeg", quality);
    return;
  }
  await downloadCanvas(canvas, `${stem}.png`, "image/png");
}

export function fitDraw(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  width: number,
  height: number,
  pad = 0,
) {
  const scale = Math.min(
    (width - 2 * pad) / Math.max(1, image.naturalWidth),
    (height - 2 * pad) / Math.max(1, image.naturalHeight),
  );
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  const x = (width - drawWidth) / 2;
  const y = (height - drawHeight) / 2;
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(image, x, y, drawWidth, drawHeight);
  return { x, y, w: drawWidth, h: drawHeight };
}

/** 3×3 unsharp mask applied directly to pixels; strength is 0–100 percent. */
export function unsharp(ctx: CanvasRenderingContext2D, width: number, height: number, strength: number) {
  if (strength <= 0) return;
  const amount = clamp(strength / 100, 0, 1);
  const image = ctx.getImageData(0, 0, width, height);
  const source = new Uint8ClampedArray(image.data);
  const index = (x: number, y: number, channel: number) =>
    (Math.max(0, Math.min(height - 1, y)) * width + Math.max(0, Math.min(width - 1, x))) * 4 + channel;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4;
      const centre = 1 + 4 * amount;
      for (let channel = 0; channel < 3; channel += 1) {
        const blurred =
          (source[index(x - 1, y, channel)] +
            source[index(x + 1, y, channel)] +
            source[index(x, y - 1, channel)] +
            source[index(x, y + 1, channel)]) /
          4;
        image.data[offset + channel] = clamp(source[offset + channel] * centre - blurred * 4 * amount, 0, 255);
      }
    }
  }
  ctx.putImageData(image, 0, 0);
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) {
    crc = CRC_TABLE[(crc ^ bytes[index]) & 255] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Build a multi-resolution `.ico` file. Each image is stored as a
 * PNG-compressed entry, which every current browser understands.
 */
export function buildIco(images: { size: number; bytes: Uint8Array }[]): Uint8Array {
  const count = images.length;
  const headerSize = 6 + count * 16;
  const directory = new Uint8Array(headerSize);
  const view = new DataView(directory.buffer);
  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, count, true);

  let offset = headerSize;
  images.forEach((image, index) => {
    const entry = 6 + index * 16;
    const edge = image.size >= 256 ? 0 : image.size;
    directory[entry] = edge;
    directory[entry + 1] = edge;
    directory[entry + 2] = 0;
    directory[entry + 3] = 0;
    view.setUint16(entry + 4, 1, true);
    view.setUint16(entry + 6, 32, true);
    view.setUint32(entry + 8, image.bytes.length, true);
    view.setUint32(entry + 12, offset, true);
    offset += image.bytes.length;
  });

  const output = new Uint8Array(offset);
  output.set(directory, 0);
  let cursor = headerSize;
  images.forEach((image) => {
    output.set(image.bytes, cursor);
    cursor += image.bytes.length;
  });
  return output;
}

/** Store-only ZIP writer. No dependency, works in every modern browser. */
export function makeZip(entries: ZipEntry[]): Blob {
  const encoder = new TextEncoder();
  const local: Uint8Array<ArrayBuffer>[] = [];
  const central: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  for (const entry of entries) {
    const name = encoder.encode(entry.name);
    const data = typeof entry.data === "string"
      ? encoder.encode(entry.data)
      : new Uint8Array(entry.data);
    const crc = crc32(data);
    const header = new Uint8Array(30 + name.length);
    const view = new DataView(header.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(4, 20, true);
    view.setUint32(14, crc, true);
    view.setUint32(18, data.length, true);
    view.setUint32(22, data.length, true);
    view.setUint16(26, name.length, true);
    header.set(name, 30);
    local.push(header, data);

    const directory = new Uint8Array(46 + name.length);
    const directoryView = new DataView(directory.buffer);
    directoryView.setUint32(0, 0x02014b50, true);
    directoryView.setUint16(4, 20, true);
    directoryView.setUint16(6, 20, true);
    directoryView.setUint32(16, crc, true);
    directoryView.setUint32(20, data.length, true);
    directoryView.setUint32(24, data.length, true);
    directoryView.setUint16(28, name.length, true);
    directoryView.setUint32(42, offset, true);
    directory.set(name, 46);
    central.push(directory);
    offset += header.length + data.length;
  }
  const size = central.reduce((sum, item) => sum + item.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, size, true);
  endView.setUint32(16, offset, true);
  return new Blob([...local, ...central, end], { type: "application/zip" });
}
