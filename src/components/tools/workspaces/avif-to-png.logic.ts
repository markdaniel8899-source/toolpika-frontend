/**
 * Browser-only helpers for AVIF to PNG.
 *
 * Decoding is done by the browser's own image decoder; encoding is always
 * lossless PNG through a canvas. The embedded sample is a real 288 byte AVIF
 * container, so "Try sample" exercises the same decode path as a user file.
 */

const SAMPLE_BASE64 =
  "AAAAHGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZgAAAOptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAAA5waXRtAAAAAAABAAAAImlsb2MAAAAAREAAAQABAAAAAAEOAAEAAAAAAAAAEgAAACNpaW5mAAAAAAABAAAAFWluZmUCAAAAAAEAAGF2MDEAAAAAamlwcnAAAABLaXBjbwAAABNjb2xybmNseAABAA0ABoAAAAAMYXYxQ4EgAgAAAAAUaXNwZQAAAAAAAAABAAAAAQAAABBwaXhpAAAAAAMICAgAAAAXaXBtYQAAAAAAAAABAAEEAYIDBAAAABptZGF0EgAKBzgABhAQ0GkyBRAAAAtA";

const BRANDS = ["avif", "avis", "mif1", "msf1"];

export function isAvif(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  let header = "";
  for (let index = 4; index < 12; index += 1) header += String.fromCharCode(bytes[index] ?? 0);
  if (header.slice(0, 4) !== "ftyp") return false;
  return BRANDS.includes(header.slice(4, 8));
}

export function sampleAvifFile(): File {
  const binary = atob(SAMPLE_BASE64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new File([bytes], "toolpika-sample.avif", { type: "image/avif" });
}

/** Prefer a generated AVIF when the browser can encode it; otherwise use the embedded file. */
export async function sampleAvif(): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 270;
  const ctx = canvas.getContext("2d");
  if (!ctx) return sampleAvifFile();
  const gradient = ctx.createLinearGradient(0, 0, 480, 270);
  gradient.addColorStop(0, "#151727");
  gradient.addColorStop(0.55, "#37317f");
  gradient.addColorStop(1, "#6d5cf0");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 480, 270);
  ctx.fillStyle = "#b6adff";
  ctx.beginPath();
  ctx.arc(110, 90, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#5ee0b0";
  ctx.beginPath();
  ctx.arc(390, 205, 78, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 34px Arial, sans-serif";
  ctx.fillText("TOOLPIKA", 30, 160);
  ctx.fillStyle = "#c9c4f6";
  ctx.font = "14px Arial, sans-serif";
  ctx.fillText("AVIF sample", 30, 186);

  const blob = await new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob(resolve, "image/avif", 0.85);
    } catch {
      resolve(null);
    }
  });
  if (blob && blob.type === "image/avif") {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (isAvif(bytes)) return new File([blob], "toolpika-sample.avif", { type: "image/avif" });
  }
  return sampleAvifFile();
}

export function decodeImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("decode_failed"));
    image.src = url;
  });
}

export function encodePng(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function stem(name: string): string {
  return name.replace(/\.[^.]+$/u, "") || "image";
}

/* --- Bit depth reader ---------------------------------------------------- */

/**
 * AVIF stores the channel depth in a `pixi` PixelInformationBox, either
 * directly inside `meta` or under `iprp` / `ipco`. The reader walks those
 * three levels only, which is enough for the pixels an encoder writes.
 */
export function readAvifBitDepth(bytes: Uint8Array): string {
  const ascii = (start: number, end: number) => {
    let out = "";
    for (let index = start; index < Math.min(end, bytes.length); index += 1) {
      const code = bytes[index] ?? 0;
      if (code === 0) break;
      out += String.fromCharCode(code);
    }
    return out;
  };

  const u32 = (at: number) => {
    if (at + 4 > bytes.length) return 0;
    return (
      ((bytes[at] ?? 0) * 0x1000000) +
      ((bytes[at + 1] ?? 0) << 16) +
      ((bytes[at + 2] ?? 0) << 8) +
      (bytes[at + 3] ?? 0)
    );
  };

  interface Box { type: string; body: number; end: number }
  const listBoxes = (start: number, end: number): Box[] => {
    const boxes: Box[] = [];
    let position = Math.max(0, start);
    const limit = Math.min(bytes.length, end);
    while (position + 8 <= limit && boxes.length < 64) {
      const size32 = u32(position);
      const type = ascii(position + 4, position + 8);
      if (!type || /[^\x20-\x7e]/u.test(type)) break;
      let size = size32;
      let header = 8;
      if (size32 === 1) {
        if (position + 16 > limit) break;
        size = u32(position + 8) * 0x100000000 + u32(position + 12);
        header = 16;
      } else if (size32 === 0) {
        size = limit - position;
      }
      if (size < header || !Number.isFinite(size)) break;
      const boxEnd = Math.min(limit, position + size);
      boxes.push({ type, body: position + header, end: boxEnd });
      position = boxEnd;
    }
    return boxes;
  };

  const depthOf = (box: Box): string | null => {
    // pixi is a FullBox: 4 bytes of version and flags before the payload.
    const body = box.body + 4;
    if (body >= box.end) return null;
    const channels = bytes[body] ?? 0;
    if (!channels) return null;
    const depths: number[] = [];
    for (let index = 0; index < Math.min(channels, 8); index += 1) {
      depths.push(bytes[body + 1 + index] ?? 0);
    }
    return depths.length ? depths.join(" / ") : null;
  };

  const top = listBoxes(0, bytes.length);
  const meta = top.find((box) => box.type === "meta");
  if (!meta) return "-";

  const children = listBoxes(meta.body + 4, meta.end);
  const direct = children.find((box) => box.type === "pixi");
  if (direct) {
    const depth = depthOf(direct);
    if (depth) return `${depth} bit`;
  }

  const iprp = children.find((box) => box.type === "iprp");
  if (!iprp) return "-";
  const ipco = listBoxes(iprp.body, iprp.end).find((box) => box.type === "ipco");
  if (!ipco) return "-";
  const pixi = listBoxes(ipco.body, ipco.end).find((box) => box.type === "pixi");
  if (!pixi) return "-";
  const depth = depthOf(pixi);
  return depth ? `${depth} bit` : "-";
}
