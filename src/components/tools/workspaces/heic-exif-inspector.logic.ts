/**
 * HEIC / HEIF EXIF reader.
 *
 * EXIF in HEIC is stored as a TIFF payload inside an item in the ISO BMFF
 * meta box. This module walks the boxes, locates the Exif item through iloc,
 * and decodes the TIFF tags. XMP items are reported but not executed.
 */

export interface HeicExifReport {
  brands: string[];
  items: { id: number; type: string; name: string }[];
  width: number | null;
  height: number | null;
  exifPresent: boolean;
  tiffBytes: number;
  fields: { label: string; value: string }[];
  tags: { label: string; value: string }[];
  note: string;
}

interface Box {
  type: string;
  start: number;
  body: number;
  end: number;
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

function u16le(bytes: Uint8Array, at: number): number {
  if (at + 2 > bytes.length) return 0;
  return (bytes[at] ?? 0) | ((bytes[at + 1] ?? 0) << 8);
}

function u32(bytes: Uint8Array, at: number): number {
  if (at + 4 > bytes.length) return 0;
  return ((bytes[at] ?? 0) * 0x1000000) + ((bytes[at + 1] ?? 0) << 16) + ((bytes[at + 2] ?? 0) << 8) + (bytes[at + 3] ?? 0);
}

function u32le(bytes: Uint8Array, at: number): number {
  if (at + 4 > bytes.length) return 0;
  return (bytes[at] ?? 0) | ((bytes[at + 1] ?? 0) << 8) | ((bytes[at + 2] ?? 0) << 16) | ((bytes[at + 3] ?? 0) * 0x1000000);
}

function listBoxes(bytes: Uint8Array, start: number, end: number): Box[] {
  const boxes: Box[] = [];
  let position = Math.max(0, start);
  const limit = Math.min(bytes.length, end);
  while (position + 8 <= limit && boxes.length < 200) {
    const size = u32(bytes, position);
    const type = ascii(bytes, position + 4, position + 8);
    let header = 8;
    let total = size;
    if (size === 1) {
      if (position + 16 > limit) break;
      total = u32(bytes, position + 8) * 0x100000000 + u32(bytes, position + 12);
      header = 16;
    } else if (size === 0) {
      total = limit - position;
    }
    if (!type || total < header || !Number.isFinite(total)) break;
    const boxEnd = Math.min(limit, position + total);
    boxes.push({ type, start: position, body: position + header, end: boxEnd });
    position = boxEnd;
  }
  return boxes;
}

const EXIF_LABELS: Record<number, string> = {
  0x010e: "Image description",
  0x010f: "Make",
  0x0110: "Model",
  0x0112: "Orientation",
  0x011a: "X resolution",
  0x011b: "Y resolution",
  0x0128: "Resolution unit",
  0x0131: "Software",
  0x0132: "Date and time",
  0x013b: "Artist",
  0x8298: "Copyright",
  0x829a: "Exposure time",
  0x829d: "F-number",
  0x8822: "Exposure program",
  0x8827: "ISO speed",
  0x9003: "Date taken",
  0x9004: "Date digitised",
  0x9204: "Exposure bias",
  0x9209: "Flash",
  0x920a: "Focal length",
  0xa002: "Pixel X dimension",
  0xa003: "Pixel Y dimension",
  0xa405: "Focal length in 35 mm",
  0xa434: "Lens model",
};

interface Value {
  numbers: number[];
  text: string;
}

function readValue(tiff: Uint8Array, entry: number, little: boolean): Value {
  const read16 = little ? u16le : u16;
  const read32 = little ? u32le : u32;
  const type = read16(tiff, entry + 2);
  const count = read32(tiff, entry + 4);
  if (count === 0 || count > 64) return { numbers: [], text: "" };
  const unit = type === 3 || type === 8 ? 2 : type === 4 || type === 9 || type === 11 ? 4 : type === 5 || type === 10 || type === 12 ? 8 : 1;
  const at = unit * count <= 4 ? entry + 8 : read32(tiff, entry + 8);
  if (at < 0 || at + unit > tiff.length) return { numbers: [], text: "" };
  if (type === 2 || type === 7) {
    let text = "";
    for (let index = at; index < Math.min(tiff.length, at + count); index += 1) {
      const code = tiff[index] ?? 0;
      if (code === 0) break;
      text += String.fromCharCode(code);
    }
    return { numbers: [], text: text.trim() };
  }
  const numbers: number[] = [];
  for (let index = 0; index < Math.min(count, 16); index += 1) {
    const offset = at + index * unit;
    if (offset + unit > tiff.length) break;
    if (type === 3 || type === 8) numbers.push(read16(tiff, offset));
    else if (type === 4 || type === 9) numbers.push(read32(tiff, offset));
    else if (type === 5 || type === 10) {
      const denominator = read32(tiff, offset + 4);
      numbers.push(denominator ? read32(tiff, offset) / denominator : 0);
    } else if (type === 11) {
      const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
      numbers.push(view.getFloat32(offset, little));
    } else if (type === 12) {
      const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
      numbers.push(view.getFloat64(offset, little));
    } else numbers.push(tiff[offset] ?? 0);
  }
  return { numbers, text: "" };
}

interface ParsedTiff {
  fields: { label: string; value: string }[];
  tags: { label: string; value: string }[];
  width: number | null;
  height: number | null;
  gps: string;
}

function parseTiff(tiff: Uint8Array): ParsedTiff {
  const empty: ParsedTiff = { fields: [], tags: [], width: null, height: null, gps: "-" };
  if (tiff.length < 8) return empty;
  const little = ascii(tiff, 0, 2) === "II";
  const read16 = little ? u16le : u16;
  const read32 = little ? u32le : u32;
  if (read16(tiff, 2) !== 42) return empty;
  const ifd0 = read32(tiff, 4);
  if (ifd0 + 2 > tiff.length) return empty;

  const tags: { label: string; value: string }[] = [];
  const values = new Map<number, Value>();
  const walk = (offset: number, limit: number) => {
    if (offset < 0 || offset + 2 > tiff.length) return;
    const count = read16(tiff, offset);
    for (let index = 0; index < Math.min(count, limit); index += 1) {
      const entry = offset + 2 + index * 12;
      if (entry + 12 > tiff.length) break;
      const tag = read16(tiff, entry);
      const value = readValue(tiff, entry, little);
      values.set(tag, value);
      const formatted = value.text || value.numbers.map((number) => number.toFixed(3)).join(", ");
      if (formatted) tags.push({ label: EXIF_LABELS[tag] ?? `Tag 0x${tag.toString(16).toUpperCase()}`, value: formatted.slice(0, 120) });
    }
  };

  walk(ifd0, 120);
  const exifPointer = values.get(0x8769)?.numbers[0] ?? 0;
  if (exifPointer > 0) walk(Math.round(exifPointer), 120);
  const gpsPointer = values.get(0x8825)?.numbers[0] ?? 0;
  if (gpsPointer > 0) walk(Math.round(gpsPointer), 120);

  const get = (tag: number) => values.get(tag) ?? { numbers: [], text: "" };
  const latRef = get(0x0001).text;
  const lonRef = get(0x0003).text;
  const lat = get(0x0002).numbers;
  const lon = get(0x0004).numbers;
  let gps = "-";
  if (lat.length >= 3 && lon.length >= 3) {
    const latitude = (lat[0] + lat[1] / 60 + lat[2] / 3600) * (latRef === "S" ? -1 : 1);
    const longitude = (lon[0] + lon[1] / 60 + lon[2] / 3600) * (lonRef === "W" ? -1 : 1);
    gps = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
  }

  const exposure = get(0x829a).numbers[0];
  const fields = [
    { label: "Make", value: get(0x010f).text || "-" },
    { label: "Model", value: get(0x0110).text || "-" },
    { label: "Software", value: get(0x0131).text || "-" },
    { label: "Date taken", value: get(0x9003).text || get(0x0132).text || "-" },
    { label: "Exposure time", value: exposure ? `1/${Math.round(1 / exposure)} s` : "-" },
    { label: "F-number", value: get(0x829d).numbers.length ? `f/${get(0x829d).numbers[0].toFixed(1)}` : "-" },
    { label: "ISO", value: String(get(0x8827).numbers[0] ?? "-") },
    { label: "Lens", value: get(0xa434).text || "-" },
    { label: "GPS", value: gps },
  ];

  return {
    fields,
    tags,
    width: get(0xa002).numbers[0] || null,
    height: get(0xa003).numbers[0] || null,
    gps,
  };
}

export function inspectHeicExif(bytes: Uint8Array): HeicExifReport {
  const top = listBoxes(bytes, 0, bytes.length);
  const ftyp = top.find((box) => box.type === "ftyp");
  const brands: string[] = [];
  if (ftyp) {
    for (let at = ftyp.body + 8; at + 4 <= ftyp.end && brands.length < 12; at += 4) brands.push(ascii(bytes, at, at + 4));
  }

  const meta = top.find((box) => box.type === "meta");
  const metaChildren = meta ? listBoxes(bytes, meta.body + 4, meta.end) : [];

  const items: { id: number; type: string; name: string }[] = [];
  const iinf = metaChildren.find((box) => box.type === "iinf");
  if (iinf) {
    const version = bytes[iinf.body] ?? 0;
    const count = version === 0 ? u16(bytes, iinf.body + 4) : u32(bytes, iinf.body + 4);
    const entriesStart = version === 0 ? iinf.body + 6 : iinf.body + 8;
    let position = entriesStart;
    for (let index = 0; index < Math.min(count, 64); index += 1) {
      if (position + 8 > iinf.end) break;
      const size = u32(bytes, position);
      const type = ascii(bytes, position + 4, position + 8);
      if (type !== "infe" || size < 12 || position + size > iinf.end) break;
      const body = position + 8;
      const infeVersion = bytes[body] ?? 0;
      const id = infeVersion <= 1 ? u16(bytes, body + 4) : u32(bytes, body + 4);
      const typeAt = infeVersion <= 1 ? body + 8 : body + 10;
      items.push({ id, type: ascii(bytes, typeAt, typeAt + 4), name: ascii(bytes, typeAt + 4, position + size) });
      position += size;
    }
  }

  const locations = new Map<number, { offset: number; length: number }>();
  const iloc = metaChildren.find((box) => box.type === "iloc");
  if (iloc) {
    const version = bytes[iloc.body] ?? 0;
    const flags = ((bytes[iloc.body + 1] ?? 0) << 16) | ((bytes[iloc.body + 2] ?? 0) << 8) | (bytes[iloc.body + 3] ?? 0);
    const offsetSize = version >= 2 ? 4 + ((flags >> 4) & 15) : (flags >> 4) & 15;
    const lengthSize = version >= 2 ? 4 + (flags & 15) : flags & 15;
    const baseSize = (flags >> 8) & 15;
    const indexSize = version >= 1 ? (flags >> 12) & 15 : 0;
    const countAt = iloc.body + 4;
    const count = version >= 2 ? u32(bytes, countAt) : u16(bytes, countAt);
    let position = countAt + (version >= 2 ? 4 : 2);
    const readSized = (at: number, size: number) => {
      if (size === 2) return u16(bytes, at);
      if (size === 4) return u32(bytes, at);
      if (size === 8) return u32(bytes, at) * 0x100000000 + u32(bytes, at + 4);
      return 0;
    };
    for (let index = 0; index < Math.min(count, 64); index += 1) {
      const id = readSized(position, 2);
      position += 2 + 2 + baseSize;
      if (position + 2 > iloc.end) break;
      const extentCount = u16(bytes, position);
      position += 2;
      let firstOffset = 0;
      let firstLength = 0;
      for (let extent = 0; extent < Math.min(extentCount, 8); extent += 1) {
        const valueOffset = readSized(position + indexSize, offsetSize);
        const valueLength = readSized(position + indexSize + offsetSize, lengthSize);
        position += indexSize + offsetSize + lengthSize;
        if (extent === 0) {
          firstOffset = valueOffset;
          firstLength = valueLength;
        }
        if (position > iloc.end) break;
      }
      locations.set(id, { offset: firstOffset, length: firstLength });
    }
  }

  let width: number | null = null;
  let height: number | null = null;
  const iprp = metaChildren.find((box) => box.type === "iprp");
  if (iprp) {
    const ipco = listBoxes(bytes, iprp.body, iprp.end).find((box) => box.type === "ipco");
    if (ipco) {
      const ispe = listBoxes(bytes, ipco.body, ipco.end).find((box) => box.type === "ispe");
      if (ispe && ispe.body + 8 <= ispe.end) {
        width = u32(bytes, ispe.body + 4);
        height = u32(bytes, ispe.body + 8);
      }
    }
  }

  const exifItem = items.find((item) => item.type === "Exif" || item.type === "exif");
  const location = exifItem ? locations.get(exifItem.id) : undefined;
  let parsed: ParsedTiff = { fields: [], tags: [], width: null, height: null, gps: "-" };
  if (location && location.length > 0 && location.offset + location.length <= bytes.length) {
    parsed = parseTiff(bytes.subarray(location.offset, location.offset + location.length));
  }

  const fields = [
    { label: "Container", value: ftyp ? "ISO BMFF (HEIC)" : "Not a HEIC container" },
    { label: "Major brand", value: ftyp ? ascii(bytes, ftyp.body, ftyp.body + 4) || "-" : "-" },
    { label: "Compatible brands", value: brands.slice(0, 6).join(", ") || "-" },
    { label: "Items", value: String(items.length) },
    { label: "Exif item", value: exifItem ? `ID ${exifItem.id}` : "Not present" },
    { label: "Exif payload", value: location ? `${location.length} B` : "-" },
    { label: "Image dimensions", value: width && height ? `${width} x ${height} px` : parsed.width && parsed.height ? `${parsed.width} x ${parsed.height} px` : "-" },
    ...parsed.fields,
  ];

  return {
    brands,
    items,
    width: width ?? parsed.width,
    height: height ?? parsed.height,
    exifPresent: Boolean(exifItem && location && location.length > 0),
    tiffBytes: location?.length ?? 0,
    fields,
    tags: parsed.tags,
    note: parsed.tags.length
      ? "Tags are read from the Exif item inside this HEIC file."
      : "No readable EXIF tags were found in the Exif item.",
  };
}

/* Sample construction ------------------------------------------------------ */

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function box(type: string, payload: Uint8Array): Uint8Array {
  const out = new Uint8Array(8 + payload.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, out.length, false);
  for (let index = 0; index < 4; index += 1) out[4 + index] = type.charCodeAt(index);
  out.set(payload, 8);
  return out;
}

function fullBox(type: string, version: number, flags: number, payload: Uint8Array): Uint8Array {
  const data = new Uint8Array(4 + payload.length);
  data[0] = version;
  data[1] = (flags >> 16) & 255;
  data[2] = (flags >> 8) & 255;
  data[3] = flags & 255;
  data.set(payload, 4);
  return box(type, data);
}

function asciiPayload(value: string): Uint8Array {
  return new TextEncoder().encode(`${value}\0`);
}

function longPayload(value: number): Uint8Array {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint32(0, value, true);
  return out;
}

function shortPayload(value: number): Uint8Array {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint16(0, value, true);
  return out;
}

function rationalPayload(numerator: number, denominator: number): Uint8Array {
  const out = new Uint8Array(8);
  const view = new DataView(out.buffer);
  view.setUint32(0, numerator, true);
  view.setUint32(4, denominator, true);
  return out;
}

interface TEntry {
  tag: number;
  type: number;
  count: number;
  payload: Uint8Array;
}

function writeIfd(view: DataView, tiff: Uint8Array, offset: number, entries: TEntry[], cursor: number): number {
  view.setUint16(offset, entries.length, true);
  let dataCursor = cursor;
  entries.forEach((entry, index) => {
    const at = offset + 2 + index * 12;
    view.setUint16(at, entry.tag, true);
    view.setUint16(at + 2, entry.type, true);
    view.setUint32(at + 4, entry.count, true);
    if (entry.payload.length <= 4) {
      tiff.set(entry.payload, at + 8);
    } else {
      while (dataCursor % 4 !== 0) dataCursor += 1;
      view.setUint32(at + 8, dataCursor, true);
      tiff.set(entry.payload, dataCursor);
      dataCursor += entry.payload.length;
    }
  });
  return dataCursor;
}

function sampleTiff(): Uint8Array {
  const make = asciiPayload("Toolpika");
  const model = asciiPayload("HEIC Sample");
  const date = asciiPayload("2026:06:15 12:35:00");
  const ifd0: TEntry[] = [
    { tag: 0x010f, type: 2, count: make.length, payload: make },
    { tag: 0x0110, type: 2, count: model.length, payload: model },
    { tag: 0x0132, type: 2, count: date.length, payload: date },
    { tag: 0x8769, type: 4, count: 1, payload: longPayload(0) },
    { tag: 0x8825, type: 4, count: 1, payload: longPayload(0) },
  ];
  const exif: TEntry[] = [
    { tag: 0x9003, type: 2, count: date.length, payload: date },
    { tag: 0x829a, type: 5, count: 1, payload: rationalPayload(1, 125) },
    { tag: 0x829d, type: 5, count: 1, payload: rationalPayload(28, 10) },
    { tag: 0x8827, type: 3, count: 1, payload: shortPayload(200) },
    { tag: 0xa002, type: 4, count: 1, payload: longPayload(4032) },
    { tag: 0xa003, type: 4, count: 1, payload: longPayload(3024) },
  ];
  const lat = concat([rationalPayload(51, 1), rationalPayload(30, 1), rationalPayload(264, 10)]);
  const lon = concat([rationalPayload(73, 1), rationalPayload(59, 1), rationalPayload(246, 10)]);
  const gps: TEntry[] = [
    { tag: 0x0001, type: 2, count: 2, payload: asciiPayload("N") },
    { tag: 0x0002, type: 5, count: 3, payload: lat },
    { tag: 0x0003, type: 2, count: 2, payload: asciiPayload("W") },
    { tag: 0x0004, type: 5, count: 3, payload: lon },
  ];

  const exifOffset = 8 + 2 + ifd0.length * 12 + 4;
  const gpsOffset = exifOffset + 2 + exif.length * 12 + 4;
  ifd0[3].payload = longPayload(exifOffset);
  ifd0[4].payload = longPayload(gpsOffset);

  const scratch = new Uint8Array(640);
  const view = new DataView(scratch.buffer);
  scratch[0] = 0x49;
  scratch[1] = 0x49;
  view.setUint16(2, 42, true);
  view.setUint32(4, 8, true);
  let cursor = gpsOffset + 2 + gps.length * 12 + 4;
  cursor = writeIfd(view, scratch, 8, ifd0, cursor);
  cursor = writeIfd(view, scratch, exifOffset, exif, cursor);
  cursor = writeIfd(view, scratch, gpsOffset, gps, cursor);
  return scratch.subarray(0, cursor);
}

function infe(id: number, type: string, name: string): Uint8Array {
  const payload = concat([new Uint8Array([id >> 8, id & 255, 0, 0]), new TextEncoder().encode(type), asciiPayload(name)]);
  return fullBox("infe", 0, 0, payload);
}

function iloc(primaryOffset: number, primaryLength: number, exifOffset: number, exifLength: number): Uint8Array {
  const view = new DataView(new ArrayBuffer(2 + 2 * (2 + 2 + 2 + 8)));
  let at = 0;
  view.setUint16(at, 2, false); at += 2;
  const item = (id: number, offset: number, length: number) => {
    view.setUint16(at, id, false); at += 2;
    view.setUint16(at, 0, false); at += 2;
    view.setUint16(at, 1, false); at += 2;
    view.setUint32(at, offset, false); at += 4;
    view.setUint32(at, length, false); at += 4;
  };
  item(1, primaryOffset, primaryLength);
  item(2, exifOffset, exifLength);
  return fullBox("iloc", 0, 0x44, new Uint8Array(view.buffer));
}

function makeMeta(primaryOffset: number, primaryLength: number, exifOffset: number, exifLength: number): Uint8Array {
  const hdlrPayload = concat([
    new Uint8Array(4),
    new TextEncoder().encode("pict"),
    new Uint8Array(12),
    asciiPayload("Toolpika"),
  ]);
  const pitmPayload = new Uint8Array([0, 1]);
  const iinfPayload = concat([new Uint8Array([0, 2]), infe(1, "hvc1", "Primary"), infe(2, "Exif", "Exif")]);
  const ispePayload = new Uint8Array(8);
  const ispeView = new DataView(ispePayload.buffer);
  ispeView.setUint32(0, 4032, false);
  ispeView.setUint32(4, 3024, false);
  const children = concat([
    fullBox("hdlr", 0, 0, hdlrPayload),
    fullBox("pitm", 0, 0, pitmPayload),
    fullBox("iinf", 0, 0, iinfPayload),
    iloc(primaryOffset, primaryLength, exifOffset, exifLength),
    box("iprp", box("ipco", fullBox("ispe", 0, 0, ispePayload))),
  ]);
  return box("meta", concat([new Uint8Array(4), children]));
}

export function createSampleHeic(): File {
  const ftypPayload = concat([
    new TextEncoder().encode("heic"),
    new Uint8Array(4),
    new TextEncoder().encode("heicmif1mini"),
  ]);
  const ftyp = box("ftyp", ftypPayload);
  const tiff = sampleTiff();
  const placeholderMeta = makeMeta(0, 16, 0, tiff.length);
  const mdatStart = ftyp.length + placeholderMeta.length + 8;
  const primaryOffset = mdatStart;
  const exifOffset = mdatStart + 16;
  const meta = makeMeta(primaryOffset, 16, exifOffset, tiff.length);
  const mdat = box("mdat", concat([new Uint8Array(16), tiff]));
  return new File([concat([ftyp, meta, mdat]).slice()], "toolpika-heic-sample.heic", { type: "image/heic" });
}
