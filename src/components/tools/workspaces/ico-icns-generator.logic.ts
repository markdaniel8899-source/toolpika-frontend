/**
 * Windows ICO and Apple ICNS container writers.
 *
 * Every entry uses a PNG payload, the same form both operating systems accept
 * for modern icon sets, so no native tool or upload is needed.
 */

export const ICO_SIZES = [16, 32, 48, 64, 128, 256];
export const ICNS_SIZES = [16, 32, 64, 128, 256, 512, 1024];

const ICNS_TYPES: Record<number, string> = {
  16: "icp4",
  32: "icp5",
  64: "icp6",
  128: "ic07",
  256: "ic08",
  512: "ic09",
  1024: "ic10",
};

export function icnsType(size: number): string {
  return ICNS_TYPES[size] ?? "ic08";
}

/**
 * Windows ICO container writer.
 *
 * Layout: ICONDIR (6 bytes) followed by one 16 byte ICONDIRENTRY per size,
 * then the image payloads. A width or height of 256 is stored as 0 because
 * the field is a single byte.
 */
export function buildIco(images: { size: number; bytes: Uint8Array }[]): Uint8Array {
  const header = new Uint8Array(6 + images.length * 16);
  const view = new DataView(header.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type: icon
  view.setUint16(4, images.length, true);

  let offset = header.length;
  images.forEach((image, index) => {
    const at = 6 + index * 16;
    header[at] = image.size >= 256 ? 0 : image.size;
    header[at + 1] = image.size >= 256 ? 0 : image.size;
    header[at + 2] = 0; // palette size
    header[at + 3] = 0; // reserved
    view.setUint16(at + 4, 1, true); // colour planes
    view.setUint16(at + 6, 32, true); // bits per pixel
    view.setUint32(at + 8, image.bytes.length, true);
    view.setUint32(at + 12, offset, true);
    offset += image.bytes.length;
  });

  const out = new Uint8Array(offset);
  out.set(header, 0);
  let cursor = header.length;
  for (const image of images) {
    out.set(image.bytes, cursor);
    cursor += image.bytes.length;
  }
  return out;
}

/** Apple ICNS container writer. Every entry uses PNG payloads, the same form
 * macOS accepts for modern icon sets, so no native tool or upload is needed.
 */
export function buildIcns(images: { size: number; bytes: Uint8Array }[]): Uint8Array {
  const chunks = images.map((image) => {
    const type = icnsType(image.size);
    const chunk = new Uint8Array(8 + image.bytes.length);
    const view = new DataView(chunk.buffer);
    for (let index = 0; index < 4; index += 1) chunk[index] = type.charCodeAt(index);
    view.setUint32(4, chunk.length, false);
    chunk.set(image.bytes, 8);
    return chunk;
  });
  const total = 8 + chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  out[0] = 0x69; // i
  out[1] = 0x63; // c
  out[2] = 0x6e; // n
  out[3] = 0x73; // s
  view.setUint32(4, total, false);
  let offset = 8;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

/** Centre-crop the source into a square canvas, keeping transparency. */
export function drawIcon(ctx: CanvasRenderingContext2D, image: CanvasImageSource, size: number): void {
  const sourceWidth = (image as HTMLImageElement).naturalWidth || (image as HTMLCanvasElement).width || size;
  const sourceHeight = (image as HTMLImageElement).naturalHeight || (image as HTMLCanvasElement).height || size;
  ctx.clearRect(0, 0, size, size);
  const scale = Math.max(size / sourceWidth, size / sourceHeight);
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;
  ctx.drawImage(image, (size - drawWidth) / 2, (size - drawHeight) / 2, drawWidth, drawHeight);
}

export async function pngBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("encode_failed");
  return new Uint8Array(await blob.arrayBuffer());
}

export async function sampleIconFile(): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_context");
  const gradient = ctx.createLinearGradient(0, 0, 512, 512);
  gradient.addColorStop(0, "#5b4bff");
  gradient.addColorStop(1, "#0f7a5a");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.beginPath();
  ctx.roundRect?.(96, 96, 320, 320, 64);
  if (!ctx.roundRect) ctx.rect(96, 96, 320, 320);
  ctx.fill();
  ctx.fillStyle = "#151727";
  ctx.font = "800 230px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("T", 256, 262);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("encode_failed");
  return new File([blob], "toolpika-icon-sample.png", { type: "image/png" });
}
