/**
 * EXIF GPS reader for JPEG, TIFF, PNG eXIf and WebP EXIF payloads.
 * Coordinates are calculated from the stored rational degree/minute/second
 * values in the browser. No geocoding service is contacted.
 */

export interface GpsResult {
  latitude: number | null;
  longitude: number | null;
  latitudeDms: string;
  longitudeDms: string;
  altitude: number | null;
  altitudeRef: string;
  date: string;
  time: string;
  satellites: string;
  speed: string;
  track: string;
  tags: { label: string; value: string }[];
}

export interface GpsReport {
  container: string;
  tiffBytes: number;
  gps: GpsResult | null;
  rows: { label: string; value: string }[];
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

interface EntryValue {
  numbers: number[];
  text: string;
}

function readEntry(tiff: Uint8Array, entry: number, little: boolean): EntryValue {
  const read16 = little ? u16le : u16;
  const read32 = little ? u32le : u32;
  const type = read16(tiff, entry + 2);
  const count = read32(tiff, entry + 4);
  if (count === 0 || count > 64) return { numbers: [], text: "" };
  const unit = type === 3 || type === 8 ? 2 : type === 4 || type === 9 || type === 11 ? 4 : type === 5 || type === 10 || type === 12 ? 8 : 1;
  const inline = unit * count <= 4;
  const at = inline ? entry + 8 : read32(tiff, entry + 8);
  if (at < 0 || at + unit > tiff.length) return { numbers: [], text: "" };

  if (type === 2 || type === 7) {
    const end = Math.min(tiff.length, at + count);
    let text = "";
    for (let index = at; index < end; index += 1) {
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
    if (type === 3) numbers.push(read16(tiff, offset));
    else if (type === 8) numbers.push((little ? u16le : u16)(tiff, offset));
    else if (type === 4) numbers.push(read32(tiff, offset));
    else if (type === 9) numbers.push(read32(tiff, offset) | 0);
    else if (type === 5) {
      const denominator = read32(tiff, offset + 4);
      numbers.push(denominator ? read32(tiff, offset) / denominator : 0);
    } else if (type === 10) {
      const denominator = read32(tiff, offset + 4) | 0;
      numbers.push(denominator ? (read32(tiff, offset) | 0) / denominator : 0);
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

function dms(values: number[]): string {
  if (values.length < 3) return "-";
  const [degrees, minutes, seconds] = values;
  return `${Math.round(degrees)} deg ${Math.round(minutes)}' ${seconds.toFixed(1)}"`;
}

function decimal(values: number[], ref: string): number | null {
  if (values.length < 3) return null;
  const value = values[0] + values[1] / 60 + values[2] / 3600;
  const negative = ref === "S" || ref === "W";
  const result = negative ? -value : value;
  return Number.isFinite(result) ? Math.round(result * 1e6) / 1e6 : null;
}

export function parseGps(tiff: Uint8Array): GpsResult | null {
  if (tiff.length < 8) return null;
  const little = ascii(tiff, 0, 2) === "II";
  const read16 = little ? u16le : u16;
  const read32 = little ? u32le : u32;
  if (read16(tiff, 2) !== 42) return null;
  const ifd0 = read32(tiff, 4);
  if (ifd0 + 2 > tiff.length) return null;

  let gpsOffset = 0;
  const ifdCount = read16(tiff, ifd0);
  for (let index = 0; index < Math.min(ifdCount, 100); index += 1) {
    const entry = ifd0 + 2 + index * 12;
    if (entry + 12 > tiff.length) break;
    if (read16(tiff, entry) === 0x8825) gpsOffset = read32(tiff, entry + 8);
  }
  if (!gpsOffset || gpsOffset + 2 > tiff.length) return null;

  const tags = new Map<number, EntryValue>();
  const count = read16(tiff, gpsOffset);
  for (let index = 0; index < Math.min(count, 100); index += 1) {
    const entry = gpsOffset + 2 + index * 12;
    if (entry + 12 > tiff.length) break;
    tags.set(read16(tiff, entry), readEntry(tiff, entry, little));
  }

  const get = (tag: number) => tags.get(tag) ?? { numbers: [], text: "" };
  const latRef = get(0x0001).text;
  const lonRef = get(0x0003).text;
  const latValues = get(0x0002).numbers;
  const lonValues = get(0x0004).numbers;
  const altitude = get(0x0006).numbers[0];
  const altRef = get(0x0005).numbers[0];
  const timeValues = get(0x0008).numbers;

  const rows: { label: string; value: string }[] = [];
  const GPS_LABELS: Record<number, string> = {
    0x0000: "GPS version",
    0x0001: "Latitude reference",
    0x0002: "Latitude",
    0x0003: "Longitude reference",
    0x0004: "Longitude",
    0x0005: "Altitude reference",
    0x0006: "Altitude",
    0x0007: "GPS date",
    0x0008: "GPS time",
    0x000b: "Satellites",
    0x000d: "Speed reference",
    0x000e: "Speed",
    0x0010: "Track reference",
    0x0011: "Track",
    0x001d: "GPS date stamp",
  };
  for (const [tag, value] of tags) {
    const formatted = value.text || value.numbers.map((number) => number.toFixed(3)).join(", ");
    if (formatted) rows.push({ label: GPS_LABELS[tag] ?? `Tag 0x${tag.toString(16).toUpperCase()}`, value: formatted.slice(0, 100) });
  }

  return {
    latitude: decimal(latValues, latRef),
    longitude: decimal(lonValues, lonRef),
    latitudeDms: latValues.length ? `${dms(latValues)} ${latRef || "-"}` : "-",
    longitudeDms: lonValues.length ? `${dms(lonValues)} ${lonRef || "-"}` : "-",
    altitude: altitude === undefined ? null : altRef === 1 ? -altitude : altitude,
    altitudeRef: altRef === 1 ? "Below sea level" : altRef === 0 ? "Above sea level" : "-",
    date: get(0x0007).text || get(0x001d).text || "-",
    time: timeValues.length ? timeValues.map((value) => String(Math.round(value)).padStart(2, "0")).join(":") : "-",
    satellites: String(get(0x000b).numbers[0] ?? "-"),
    speed: get(0x000e).numbers.length ? `${get(0x000e).numbers[0].toFixed(1)} ${get(0x000d).text || ""}`.trim() : "-",
    track: get(0x0011).numbers.length ? `${get(0x0011).numbers[0].toFixed(1)} ${get(0x0010).text || ""}`.trim() : "-",
    tags: rows,
  };
}

export function findExifTiff(bytes: Uint8Array): { tiff: Uint8Array; container: string } | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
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
      if (marker === 0xe1 && ascii(bytes, payload, payload + 5) === "Exif" && (bytes[payload + 5] ?? 0) === 0) {
        return { tiff: bytes.subarray(payload + 6, Math.min(bytes.length, position + length)), container: "JPEG APP1" };
      }
      position += length;
    }
    return null;
  }
  const littleTiff = bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0;
  const bigTiff = bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0 && bytes[3] === 0x2a;
  if (littleTiff || bigTiff) return { tiff: bytes, container: "TIFF" };
  if (bytes[0] === 0x89 && ascii(bytes, 1, 4) === "PNG") {
    let position = 8;
    while (position + 12 <= bytes.length) {
      const length = u32(bytes, position);
      const type = ascii(bytes, position + 4, position + 8);
      if (length > bytes.length || position + 12 + length > bytes.length) break;
      if (type === "eXIf") return { tiff: bytes.subarray(position + 8, position + 8 + length), container: "PNG eXIf" };
      position += length + 12;
    }
    return null;
  }
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") {
    let position = 12;
    while (position + 8 <= bytes.length) {
      const type = ascii(bytes, position, position + 4);
      const length = u32le(bytes, position + 4);
      const start = position + 8;
      const end = Math.min(bytes.length, start + length);
      if (type === "EXIF") return { tiff: bytes.subarray(start, end), container: "WebP EXIF" };
      position = end + (length % 2);
    }
  }
  return null;
}

export function inspectGps(bytes: Uint8Array): GpsReport {
  const found = findExifTiff(bytes);
  if (!found) {
    return {
      container: "Unknown",
      tiffBytes: 0,
      gps: null,
      rows: [],
      note: "No EXIF block was found. Use a camera JPEG, TIFF, PNG with eXIf or WebP with EXIF.",
    };
  }
  const gps = parseGps(found.tiff);
  const rows = gps
    ? [
        { label: "Latitude", value: gps.latitude === null ? "-" : `${gps.latitude.toFixed(6)} (${gps.latitudeDms})` },
        { label: "Longitude", value: gps.longitude === null ? "-" : `${gps.longitude.toFixed(6)} (${gps.longitudeDms})` },
        { label: "Altitude", value: gps.altitude === null ? "-" : `${gps.altitude.toFixed(1)} m, ${gps.altitudeRef}` },
        { label: "Date", value: gps.date },
        { label: "Time (UTC)", value: gps.time },
        { label: "Satellites", value: gps.satellites },
        { label: "Speed", value: gps.speed },
        { label: "Track", value: gps.track },
      ]
    : [{ label: "GPS IFD", value: "Not present" }];
  return {
    container: found.container,
    tiffBytes: found.tiff.length,
    gps,
    rows,
    note: gps ? "Coordinates are converted from the EXIF rational values in this file." : "An EXIF block exists, but it has no GPS IFD.",
  };
}

function sampleTiff(): Uint8Array {
  const tiff = new Uint8Array(224);
  const view = new DataView(tiff.buffer);
  tiff[0] = 0x49;
  tiff[1] = 0x49;
  view.setUint16(2, 42, true);
  view.setUint32(4, 8, true);
  view.setUint16(8, 1, true);
  view.setUint16(10, 0x8825, true);
  view.setUint16(12, 4, true);
  view.setUint32(14, 1, true);
  view.setUint32(18, 26, true);

  view.setUint16(26, 8, true);
  const entry = (index: number, tag: number, type: number, count: number) => {
    const at = 28 + index * 12;
    view.setUint16(at, tag, true);
    view.setUint16(at + 2, type, true);
    view.setUint32(at + 4, count, true);
    return at + 8;
  };
  let at = entry(0, 0x0000, 1, 4);
  tiff.set([2, 3, 0, 0], at);
  at = entry(1, 0x0001, 2, 2);
  tiff.set([0x4e, 0, 0, 0], at); // N
  view.setUint32(entry(2, 0x0002, 5, 3), 128, true);
  at = entry(3, 0x0003, 2, 2);
  tiff.set([0x57, 0, 0, 0], at); // W
  view.setUint32(entry(4, 0x0004, 5, 3), 152, true);
  view.setUint32(entry(5, 0x0006, 5, 1), 176, true);
  view.setUint32(entry(6, 0x0007, 2, 11), 184, true);
  view.setUint32(entry(7, 0x0008, 5, 3), 196, true);

  const rational = (offset: number, numerator: number, denominator: number) => {
    view.setUint32(offset, numerator, true);
    view.setUint32(offset + 4, denominator, true);
  };
  rational(128, 51, 1);
  rational(136, 30, 1);
  rational(144, 264, 10);
  rational(152, 73, 1);
  rational(160, 59, 1);
  rational(168, 246, 10);
  rational(176, 45, 1);
  tiff.set([0x32, 0x30, 0x32, 0x36, 0x3a, 0x30, 0x36, 0x3a, 0x31, 0x35, 0], 184);
  rational(196, 14, 1);
  rational(204, 35, 1);
  rational(212, 200, 10);
  return tiff;
}

export async function createSampleGpsJpeg(): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_context");
  const gradient = ctx.createLinearGradient(0, 0, 640, 360);
  gradient.addColorStop(0, "#151727");
  gradient.addColorStop(1, "#5b4bff");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 640, 360);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 34px Arial, sans-serif";
  ctx.fillText("GPS sample", 28, 180);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) throw new Error("encode_failed");
  const jpeg = new Uint8Array(await blob.arrayBuffer());
  const tiff = sampleTiff();
  const payload = new Uint8Array(6 + tiff.length);
  payload[0] = 0x45; // E
  payload[1] = 0x78; // x
  payload[2] = 0x69; // i
  payload[3] = 0x66; // f
  payload[4] = 0;
  payload[5] = 0;
  payload.set(tiff, 6);

  const segment = new Uint8Array(4 + payload.length);
  const view = new DataView(segment.buffer);
  segment[0] = 0xff;
  segment[1] = 0xe1;
  view.setUint16(2, payload.length + 2, false);
  segment.set(payload, 4);
  const out = new Uint8Array(jpeg.length + segment.length);
  out.set(jpeg.subarray(0, 2), 0);
  out.set(segment, 2);
  out.set(jpeg.subarray(2), 2 + segment.length);
  return new File([out], "toolpika-gps-sample.jpg", { type: "image/jpeg" });
}
