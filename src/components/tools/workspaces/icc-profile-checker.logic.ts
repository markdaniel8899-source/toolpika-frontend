/**
 * Reads embedded ICC profiles from PNG, JPEG, WebP and AVIF bytes.
 * The header fields are decoded from the profile itself. Nothing is uploaded.
 */

export interface CheckRow {
  label: string;
  ok: boolean;
  detail: string;
}

export interface IccReport {
  kind: "png" | "jpeg" | "webp" | "avif" | "unknown";
  found: boolean;
  profile: Uint8Array | null;
  fields: { label: string; value: string }[];
  checks: CheckRow[];
  note: string;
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

async function inflate(bytes: Uint8Array, format: "deflate" | "gzip"): Promise<Uint8Array | null> {
  type Decompressor = { readable: ReadableStream<Uint8Array>; writable: WritableStream<Uint8Array> };
  const Stream = (globalThis as { DecompressionStream?: new (format: string) => Decompressor }).DecompressionStream;
  if (!Stream) return null;
  try {
    const stream = new Stream(format);
    const writer = stream.writable.getWriter();
    await writer.write(bytes as Uint8Array<ArrayBuffer>);
    await writer.close();
    const chunks: Uint8Array[] = [];
    const reader = stream.readable.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
    }
    const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.length;
    }
    return out;
  } catch {
    return null;
  }
}

function emptyReport(kind: IccReport["kind"], note: string): IccReport {
  return { kind, found: false, profile: null, fields: [], checks: [], note };
}

async function fromPng(bytes: Uint8Array): Promise<IccReport> {
  let position = 8;
  while (position + 12 <= bytes.length) {
    const length = u32(bytes, position);
    const type = ascii(bytes, position + 4, position + 8);
    if (length > bytes.length || position + 12 + length > bytes.length) break;
    if (type === "iCCP") {
      const data = bytes.subarray(position + 8, position + 8 + length);
      const keywordEnd = data.indexOf(0);
      const method = keywordEnd >= 0 ? data[keywordEnd + 1] ?? 0 : 0;
      const compressed = keywordEnd >= 0 ? data.subarray(keywordEnd + 2) : new Uint8Array(0);
      const keyword = keywordEnd > 0 ? ascii(data, 0, keywordEnd) : "ICC";
      if (method !== 0 || compressed.length === 0) {
        return emptyReport("png", "The iCCP chunk is present but its compression method is not supported.");
      }
      const profile = await inflate(compressed, "deflate");
      if (!profile) {
        return {
          ...emptyReport("png", "The iCCP chunk is present, but this browser cannot inflate zlib data."),
          fields: [{ label: "Profile name", value: keyword }, { label: "Compressed bytes", value: String(compressed.length) }],
        };
      }
      return { ...parseProfile(profile), kind: "png" };
    }
    if (type === "IEND") break;
    position += length + 12;
  }
  return emptyReport("png", "This PNG has no iCCP chunk, so no ICC profile is embedded.");
}

async function fromJpeg(bytes: Uint8Array): Promise<IccReport> {
  const chunks = new Map<number, Uint8Array>();
  let total = 0;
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
    if (marker === 0xe2 && ascii(bytes, payload, payload + 12) === "ICC_PROFILE") {
      const sequence = bytes[payload + 12] ?? 0;
      total = bytes[payload + 13] ?? 0;
      chunks.set(sequence, bytes.subarray(payload + 14, end));
    }
    position += length;
  }
  if (chunks.size === 0) return emptyReport("jpeg", "This JPEG has no ICC_PROFILE APP2 segment.");
  const size = Array.from(chunks.values()).reduce((sum, chunk) => sum + chunk.length, 0);
  const profile = new Uint8Array(size);
  let offset = 0;
  for (let index = 1; index <= Math.max(total, chunks.size); index += 1) {
    const chunk = chunks.get(index);
    if (!chunk) continue;
    profile.set(chunk, offset);
    offset += chunk.length;
  }
  return { ...parseProfile(profile.subarray(0, offset)), kind: "jpeg" };
}

async function fromWebp(bytes: Uint8Array): Promise<IccReport> {
  if (ascii(bytes, 0, 4) !== "RIFF" || ascii(bytes, 8, 12) !== "WEBP") return emptyReport("webp", "Not a WebP container.");
  let position = 12;
  while (position + 8 <= bytes.length) {
    const type = ascii(bytes, position, position + 4);
    const length = u32le(bytes, position + 4);
    const start = position + 8;
    const end = Math.min(bytes.length, start + length);
    if (type === "ICC ") return { ...parseProfile(bytes.subarray(start, end)), kind: "webp" };
    position = end + (length % 2);
  }
  return emptyReport("webp", "This WebP has no ICC chunk.");
}

function findColr(bytes: Uint8Array): Uint8Array | null {
  let position = 0;
  while (position + 8 <= bytes.length) {
    const size = u32(bytes, position);
    const type = ascii(bytes, position + 4, position + 8);
    if (!type || size < 8 || position + size > bytes.length) break;
    if (type === "meta") {
      let child = position + 12;
      const end = position + size;
      while (child + 8 <= end) {
        const childSize = u32(bytes, child);
        const childType = ascii(bytes, child + 4, child + 8);
        if (childSize < 8 || child + childSize > end) break;
        if (childType === "iprp") {
          let prop = child + 8;
          const propEnd = child + childSize;
          while (prop + 8 <= propEnd) {
            const propSize = u32(bytes, prop);
            const propType = ascii(bytes, prop + 4, prop + 8);
            if (propSize < 8 || prop + propSize > propEnd) break;
            if (propType === "ipco") {
              let item = prop + 8;
              const itemEnd = prop + propSize;
              while (item + 8 <= itemEnd) {
                const itemSize = u32(bytes, item);
                const itemType = ascii(bytes, item + 4, item + 8);
                if (itemSize < 12 || item + itemSize > itemEnd) break;
                if (itemType === "colr") {
                  const colourType = ascii(bytes, item + 12, item + 16);
                  if (colourType === "prof") return bytes.subarray(item + 16, item + itemSize);
                }
                item += itemSize;
              }
            }
            prop += propSize;
          }
        }
        child += childSize;
      }
    }
    position += size;
  }
  return null;
}

async function fromAvif(bytes: Uint8Array): Promise<IccReport> {
  const profile = findColr(bytes);
  if (!profile) return emptyReport("avif", "This AVIF has no embedded ICC profile.");
  return { ...parseProfile(profile), kind: "avif" };
}

function parseProfile(profile: Uint8Array): IccReport {
  if (profile.length < 128) {
    return {
      kind: "unknown",
      found: true,
      profile,
      fields: [{ label: "Profile bytes", value: String(profile.length) }],
      checks: [{ label: "Header length", ok: false, detail: "Fewer than 128 bytes" }],
      note: "The profile is too short to contain a standard ICC header.",
    };
  }
  const declared = u32(profile, 0);
  const version = `${(profile[8] ?? 0) & 15}.${(profile[9] ?? 0) >> 4}.${(profile[9] ?? 0) & 15}`;
  const dateParts = [u16(profile, 24), u16(profile, 26), u16(profile, 28), u16(profile, 30), u16(profile, 32), u16(profile, 34)];
  const date = `${dateParts[0]}:${String(dateParts[1]).padStart(2, "0")}:${String(dateParts[2]).padStart(2, "0")} ${String(dateParts[3]).padStart(2, "0")}:${String(dateParts[4]).padStart(2, "0")}`;
  const intentNames = ["Perceptual", "Relative colorimetric", "Saturation", "Absolute colorimetric"];
  const intent = u32(profile, 64);
  const profileId = Array.from(profile.subarray(84, 100), (byte) => byte.toString(16).padStart(2, "0")).join("");

  const fields = [
    { label: "Profile size", value: `${declared} B` },
    { label: "Version", value: `v${version}` },
    { label: "Device class", value: ascii(profile, 12, 16) || "-" },
    { label: "Colour space", value: ascii(profile, 16, 20) || "-" },
    { label: "PCS", value: ascii(profile, 20, 24) || "-" },
    { label: "Created", value: date },
    { label: "Preferred CMM", value: ascii(profile, 4, 8) || "-" },
    { label: "Rendering intent", value: intentNames[intent] ?? String(intent) },
    { label: "Manufacturer", value: ascii(profile, 48, 52) || "-" },
    { label: "Model", value: ascii(profile, 52, 56) || "-" },
    { label: "Profile ID", value: profileId },
  ];

  const checks: CheckRow[] = [
    { label: "acsp signature", ok: ascii(profile, 36, 40) === "acsp", detail: ascii(profile, 36, 40) || "missing" },
    { label: "Declared size", ok: declared === profile.length, detail: `${declared} B declared, ${profile.length} B read` },
    { label: "Colour space", ok: ["RGB ", "GRAY", "CMYK", "Lab ", "XYZ "].includes(ascii(profile, 16, 20)), detail: ascii(profile, 16, 20) || "-" },
    { label: "PCS", ok: ["XYZ ", "Lab "].includes(ascii(profile, 20, 24)), detail: ascii(profile, 20, 24) || "-" },
  ];

  return { kind: "unknown", found: true, profile, fields, checks, note: "Header fields are read directly from the embedded profile." };
}

export async function inspectIcc(bytes: Uint8Array): Promise<IccReport> {
  if (bytes[0] === 0x89 && ascii(bytes, 1, 4) === "PNG") return fromPng(bytes);
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return fromJpeg(bytes);
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return fromWebp(bytes);
  if (ascii(bytes, 4, 8) === "ftyp") return fromAvif(bytes);
  return emptyReport("unknown", "Recognise PNG, JPEG, WebP or AVIF files to inspect an ICC profile.");
}

function writeAscii(target: Uint8Array, at: number, value: string): void {
  for (let index = 0; index < value.length; index += 1) target[at + index] = value.charCodeAt(index);
}

function sampleProfile(): Uint8Array {
  const profile = new Uint8Array(128);
  const view = new DataView(profile.buffer);
  view.setUint32(0, 128, false);
  writeAscii(profile, 4, "none");
  profile[8] = 0x02;
  profile[9] = 0x10;
  writeAscii(profile, 12, "MNTR");
  writeAscii(profile, 16, "RGB ");
  writeAscii(profile, 20, "XYZ ");
  view.setUint16(24, 2026, false);
  view.setUint16(26, 6, false);
  view.setUint16(28, 15, false);
  view.setUint16(30, 12, false);
  writeAscii(profile, 36, "acsp");
  writeAscii(profile, 40, "MSFT");
  writeAscii(profile, 48, "TPKA");
  writeAscii(profile, 52, "SAMP");
  view.setUint32(64, 1, false);
  view.setInt32(68, 0x0000f6d6, false);
  view.setInt32(72, 0x00010000, false);
  view.setInt32(76, 0x0000d32d, false);
  writeAscii(profile, 80, "TPKA");
  for (let index = 0; index < 16; index += 1) profile[84 + index] = index + 1;
  return profile;
}

function insertJpegSegment(bytes: Uint8Array, payload: Uint8Array): Uint8Array {
  const segment = new Uint8Array(4 + payload.length);
  const view = new DataView(segment.buffer);
  segment[0] = 0xff;
  segment[1] = 0xe2;
  view.setUint16(2, payload.length + 2, false);
  segment.set(payload, 4);
  const out = new Uint8Array(bytes.length + segment.length);
  out.set(bytes.subarray(0, 2), 0);
  out.set(segment, 2);
  out.set(bytes.subarray(2), 2 + segment.length);
  return out;
}

export async function createSampleIccJpeg(): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 320;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_context");
  const gradient = ctx.createLinearGradient(0, 0, 480, 320);
  gradient.addColorStop(0, "#151727");
  gradient.addColorStop(1, "#6d5cf0");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 480, 320);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 30px Arial, sans-serif";
  ctx.fillText("ICC sample", 28, 150);
  ctx.fillStyle = "#c9c4f6";
  ctx.font = "14px Arial, sans-serif";
  ctx.fillText("sRGB IEC61966-2.1 style profile", 28, 178);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) throw new Error("encode_failed");
  const jpeg = new Uint8Array(await blob.arrayBuffer());
  const profile = sampleProfile();
  const payload = new Uint8Array(14 + profile.length);
  writeAscii(payload, 0, "ICC_PROFILE");
  payload[11] = 0;
  payload[12] = 1;
  payload[13] = 1;
  payload.set(profile, 14);
  const result = insertJpegSegment(jpeg, payload);
  return new File([result.slice()], "toolpika-icc-sample.jpg", { type: "image/jpeg" });
}

export function profileFileName(stem: string): string {
  return `${stem || "profile"}.icc`;
}
