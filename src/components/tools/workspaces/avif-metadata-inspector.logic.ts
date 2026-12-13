/**
 * Minimal ISO BMFF / AVIF container reader.
 *
 * Only the boxes that carry useful image facts are interpreted. Unknown boxes
 * are skipped by their declared size, so newer AVIF variants still produce a
 * report instead of an error.
 */

import { createFallbackAvifBytes, createSampleAvifBytes } from "./sample-graphic";

interface Box {
  type: string;
  start: number;
  header: number;
  body: number;
  end: number;
}

export interface AvifMeta {
  brands: string[];
  width: number | null;
  height: number | null;
  bitDepth: string;
  colorType: string;
  primaries: string;
  transfer: string;
  matrix: string;
  fullRange: string;
  alpha: boolean;
  rotation: number;
  mirror: string;
  items: string[];
  extents: number;
  mdatBytes: number;
  rows: { label: string; value: string }[];
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  const safeEnd = Math.min(bytes.length, Math.max(start, end));
  let out = "";
  for (let index = start; index < safeEnd; index += 1) {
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

function listBoxes(bytes: Uint8Array, start: number, end: number): Box[] {
  const boxes: Box[] = [];
  let position = Math.max(0, start);
  const limit = Math.min(bytes.length, end);
  while (position + 8 <= limit && boxes.length < 200) {
    const size32 = u32(bytes, position);
    const type = ascii(bytes, position + 4, position + 8);
    if (!type || /[^\x20-\x7e]/u.test(type)) break;
    let size = size32;
    let header = 8;
    if (size32 === 1) {
      if (position + 16 > limit) break;
      const high = u32(bytes, position + 8);
      const low = u32(bytes, position + 12);
      size = high * 0x100000000 + low;
      header = 16;
    } else if (size32 === 0) {
      size = limit - position;
    }
    if (size < header || !Number.isFinite(size)) break;
    const boxEnd = Math.min(limit, position + size);
    boxes.push({ type, start: position, header, body: position + header, end: boxEnd });
    position = boxEnd;
  }
  return boxes;
}

function findBox(bytes: Uint8Array, boxes: Box[], type: string): Box | null {
  return boxes.find((box) => box.type === type) ?? null;
}

function fullBody(bytes: Uint8Array, box: Box | null): number | null {
  if (!box || box.body + 4 > box.end) return null;
  return box.body + 4;
}

/**
 * AVIF writes `colr` as a plain Box whose payload starts with the four byte
 * colour type; HEIF files sometimes carry the FullBox version and flags first.
 * Accept both so the report works on either container.
 */
function colourBody(bytes: Uint8Array, box: Box): number | null {
  const types = ["nclx", "rICC", "prof"];
  const direct = ascii(bytes, box.body, box.body + 4);
  if (types.includes(direct)) return box.body;
  const body = fullBody(bytes, box);
  if (body === null) return null;
  return types.includes(ascii(bytes, body, body + 4)) ? body : null;
}

const PRIMARIES: Record<number, string> = {
  1: "BT.709",
  4: "BT.470M",
  5: "BT.470BG",
  6: "SMPTE 170M",
  7: "SMPTE 240M",
  9: "BT.2020",
  10: "SMPTE ST 428",
  11: "DCI P3",
  12: "Display P3",
  16: "BT.2020",
};

const TRANSFER: Record<number, string> = {
  1: "BT.709",
  4: "Gamma 2.2",
  5: "Gamma 2.8",
  6: "SMPTE 170M",
  7: "SMPTE 240M",
  8: "Linear",
  9: "Log",
  10: "LogSqRt",
  11: "IEC 61966-2-4",
  13: "IEC 61966-2-1",
  14: "BT.2020 10 bit",
  15: "BT.2020 12 bit",
  16: "SMPTE ST 2084",
  17: "SMPTE ST 428-1",
  18: "ARIB STD-B67",
};

const MATRIX: Record<number, string> = {
  0: "Identity",
  1: "BT.709",
  4: "FCC",
  5: "BT.470BG",
  6: "SMPTE 170M",
  7: "SMPTE 240M",
  9: "BT.2020 NCL",
  10: "BT.2020 CL",
  11: "SMPTE YCgCo",
  12: "BT.2020 NCL",
  13: "ICtCp",
};

function named(table: Record<number, string>, value: number): string {
  return `${value}${table[value] ? ` (${table[value]})` : ""}`;
}

export function inspectAvif(bytes: Uint8Array): AvifMeta {
  const top = listBoxes(bytes, 0, bytes.length);
  const ftyp = findBox(bytes, top, "ftyp");
  const brands: string[] = [];
  if (ftyp) {
    for (let at = ftyp.body + 8; at + 4 <= ftyp.end && brands.length < 12; at += 4) {
      brands.push(ascii(bytes, at, at + 4));
    }
  }

  const meta = findBox(bytes, top, "meta");
  const metaBody = fullBody(bytes, meta);
  const children = metaBody === null ? [] : listBoxes(bytes, metaBody, (meta?.end ?? 0));

  let width: number | null = null;
  let height: number | null = null;
  let bitDepth = "-";
  let colorType = "Not declared";
  let primaries = "-";
  let transfer = "-";
  let matrix = "-";
  let fullRange = "-";
  let alpha = false;
  let rotation = 0;
  let mirror = "None";
  const items: string[] = [];

  const iinf = findBox(bytes, children, "iinf");
  const iinfBody = fullBody(bytes, iinf);
  if (iinf && iinfBody !== null) {
    // iinf is a FullBox: version and flags, then the entry count, then the
    // infe boxes. The count is 16 bit in version 0 and 32 bit afterwards.
    const version = bytes[iinf.body] ?? 0;
    const countSize = version === 0 ? 2 : 4;
    const entries = listBoxes(bytes, iinfBody + countSize, iinf.end).filter((box) => box.type === "infe");
    for (const entry of entries) {
      const start = fullBody(bytes, entry);
      if (start === null) continue;
      const infeVersion = bytes[entry.body] ?? 0;
      // item_ID is 16 bit up to version 2 and 32 bit in version 3; the
      // protection index is always 16 bit and sits right after it.
      const idSize = infeVersion === 3 ? 4 : 2;
      const itemStart = start + idSize + 2;
      const type = ascii(bytes, itemStart, itemStart + 4);
      const name = ascii(bytes, itemStart + 4, entry.end);
      items.push(name ? `${type} (${name})` : type);
    }
  }

  for (const box of children) {
    const body = fullBody(bytes, box);
    if (body === null) continue;
    if (box.type === "ispe" && body + 8 <= box.end) {
      width = u32(bytes, body);
      height = u32(bytes, body + 4);
    } else if (box.type === "pixi" && body < box.end) {
      const channels = bytes[body] ?? 0;
      const depths: number[] = [];
      for (let index = 0; index < Math.min(channels, 8); index += 1) depths.push(bytes[body + 1 + index] ?? 0);
      bitDepth = depths.length ? depths.join(" / ") : "-";
    } else if (box.type === "colr") {
      const colour = colourBody(bytes, box);
      if (colour === null) continue;
      colorType = ascii(bytes, colour, colour + 4) || "Unknown";
      if (colorType === "nclx" && colour + 11 <= box.end) {
        primaries = named(PRIMARIES, u16(bytes, colour + 4));
        transfer = named(TRANSFER, u16(bytes, colour + 6));
        matrix = named(MATRIX, u16(bytes, colour + 8));
        fullRange = (bytes[colour + 10] ?? 0) & 0x80 ? "Full" : "Limited";
      }
    } else if (box.type === "hdlr" && body + 8 <= box.end) {
      if (ascii(bytes, body + 4, body + 8) === "auxl") alpha = true;
    } else if (box.type === "irot" && body < box.end) {
      rotation = ((bytes[body] ?? 0) & 3) * 90;
    } else if (box.type === "imir" && body < box.end) {
      mirror = (bytes[body] ?? 0) & 1 ? "Horizontal" : "Vertical";
    }
  }

  const iprp = findBox(bytes, children, "iprp");
  if (iprp) {
    // iprp is a plain container box, not a FullBox.
    const propertyBoxes = listBoxes(bytes, iprp.body, iprp.end);
    const ipco = findBox(bytes, propertyBoxes, "ipco");
    if (ipco) {
      for (const box of listBoxes(bytes, ipco.body, ipco.end)) {
        const body = fullBody(bytes, box);
        if (body === null) continue;
        if (box.type === "ispe" && body + 8 <= box.end) {
          width = u32(bytes, body);
          height = u32(bytes, body + 4);
        } else if (box.type === "pixi" && body < box.end) {
          const channels = bytes[body] ?? 0;
          bitDepth = Array.from({ length: Math.min(channels, 8) }, (_, index) => bytes[body + 1 + index] ?? 0).join(" / ");
        } else if (box.type === "colr") {
          const colour = colourBody(bytes, box);
          if (colour === null) continue;
          colorType = ascii(bytes, colour, colour + 4) || colorType;
          if (colorType === "nclx" && colour + 11 <= box.end) {
            primaries = named(PRIMARIES, u16(bytes, colour + 4));
            transfer = named(TRANSFER, u16(bytes, colour + 6));
            matrix = named(MATRIX, u16(bytes, colour + 8));
            fullRange = (bytes[colour + 10] ?? 0) & 0x80 ? "Full" : "Limited";
          }
        }
      }
    }
  }

  const iloc = findBox(bytes, children, "iloc");
  let extents = 0;
  const ilocBody = fullBody(bytes, iloc);
  if (iloc && ilocBody !== null) {
    const version = bytes[iloc.body] ?? 0;
    // The four size fields are packed as 4 bit values into two bytes:
    // offset_size | length_size, then base_offset_size | index_size.
    const offsetSize = (bytes[ilocBody] ?? 0) >> 4;
    const lengthSize = (bytes[ilocBody] ?? 0) & 15;
    const baseOffsetSize = (bytes[ilocBody + 1] ?? 0) >> 4;
    const indexSize = version >= 1 ? (bytes[ilocBody + 1] ?? 0) & 15 : 0;
    let position = ilocBody + 2;
    const count = version >= 2 ? u32(bytes, position) : u16(bytes, position);
    position += version >= 2 ? 4 : 2;
    for (let index = 0; index < Math.min(count, 64); index += 1) {
      position += version >= 2 ? 4 : 2;
      if (version === 1 || version === 2) position += 2;
      position += 2;
      position += baseOffsetSize;
      if (position + 2 > iloc.end) break;
      const extentCount = u16(bytes, position);
      position += 2;
      for (let extent = 0; extent < Math.min(extentCount, 32); extent += 1) {
        if (indexSize > 0) position += indexSize;
        position += offsetSize + lengthSize;
        if (position > iloc.end) break;
        extents += 1;
      }
    }
  }

  const mdatBytes = top.filter((box) => box.type === "mdat").reduce((sum, box) => sum + (box.end - box.start), 0);

  const rows = [
    { label: "Container", value: ftyp ? "ISO BMFF (AVIF)" : "Not an AVIF container" },
    { label: "Major brand", value: ascii(bytes, (ftyp?.body ?? 0), (ftyp?.body ?? 0) + 4) || "-" },
    { label: "Compatible brands", value: brands.slice(0, 6).join(", ") || "-" },
    { label: "Dimensions", value: width && height ? `${width} x ${height} px` : "-" },
    { label: "Bit depth", value: bitDepth },
    { label: "Colour type", value: colorType },
    { label: "Colour primaries", value: primaries },
    { label: "Transfer", value: transfer },
    { label: "Matrix", value: matrix },
    { label: "Colour range", value: fullRange },
    { label: "Alpha layer", value: alpha ? "Present" : "Not detected" },
    { label: "Rotation", value: `${rotation} degrees` },
    { label: "Mirror", value: mirror },
    { label: "Items", value: items.length ? items.slice(0, 5).join(", ") : "-" },
    { label: "Item extents", value: String(extents) },
    { label: "Media data", value: `${mdatBytes} B` },
    { label: "File size", value: `${bytes.length} B` },
  ];

  return {
    brands,
    width,
    height,
    bitDepth,
    colorType,
    primaries,
    transfer,
    matrix,
    fullRange,
    alpha,
    rotation,
    mirror,
    items,
    extents,
    mdatBytes,
    rows,
  };
}

/** Encodes the shared artwork as AVIF when the browser can, else returns the tiny fallback. */
export async function sampleAvifFile(): Promise<File> {
  try {
    const bytes = await createSampleAvifBytes();
    if (bytes && bytes.length > 12) {
      return new File([bytes], "toolpika-sample.avif", { type: "image/avif" });
    }
  } catch {
    // Fall through to the embedded sample.
  }
  return new File([createFallbackAvifBytes()], "toolpika-sample.avif", { type: "image/avif" });
}
