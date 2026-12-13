/**
 * One shared sample artwork for the newer image tools.
 *
 * Every "Try sample" button in the image group loads the same designed
 * graphic, so the seven tools feel like one suite instead of seven unrelated
 * gradients. The artwork is drawn on a canvas at full size and then encoded
 * with the metadata each inspector expects: EXIF + GPS for the photo tools,
 * an ICC profile for the colour checker, a pHYs block for the print tool and
 * a real AVIF encode when the browser supports one. Browsers that cannot
 * encode AVIF load a pre-rendered copy of the same artwork from public/samples.
 *
 * Everything here runs locally. Nothing is uploaded to a third party.
 */

export const SAMPLE_GRAPHIC_WIDTH = 1600;
export const SAMPLE_GRAPHIC_HEIGHT = 1000;

/** Fallback AVIF used when the browser cannot encode AVIF itself. */
const AVIF_FALLBACK_BASE64 =
  "AAAAHGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZgAAAOptZXRhAAAAAAAAACFoZGxyAAAAAAAAAABwaWN0AAAAAAAAAAAAAAAAAAAAAA5waXRtAAAAAAABAAAAImlsb2MAAAAAREAAAQABAAAAAAEOAAEAAAAAAAAAEgAAACNpaW5mAAAAAAABAAAAFWluZmUCAAAAAAEAAGF2MDEAAAAAamlwcnAAAABLaXBjbwAAABNjb2xybmNseAABAA0ABoAAAAAMYXYxQ4EgAgAAAAAUaXNwZQAAAAAAAAABAAAAAQAAABBwaXhpAAAAAAMICAgAAAAXaXBtYQAAAAAAAAABAAEEAYIDBAAAABptZGF0EgAKBzgABhAQ0GkyBRAAAAtA";

/* --------------------------------------------------------------------------
 * Artwork
 * -------------------------------------------------------------------------- */

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(x, y, width, height, r);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Draws the shared artwork: an indigo gradient sheet with a soft grid, two
 * translucent orbs and a frosted caption card.
 */
export function drawSampleArtwork(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  const unit = width / SAMPLE_GRAPHIC_WIDTH;

  const base = ctx.createLinearGradient(0, 0, width, height);
  base.addColorStop(0, "#151727");
  base.addColorStop(0.45, "#2f2a6b");
  base.addColorStop(1, "#5b4bff");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width * 0.82, height * 0.16, 0, width * 0.82, height * 0.16, width * 0.62);
  glow.addColorStop(0, "rgba(180, 166, 255, 0.45)");
  glow.addColorStop(1, "rgba(180, 166, 255, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
  ctx.lineWidth = Math.max(1, unit);
  const step = 80 * unit;
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(Math.round(x) + 0.5, 0);
    ctx.lineTo(Math.round(x) + 0.5, height);
    ctx.stroke();
  }
  for (let y = step; y < height; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, Math.round(y) + 0.5);
    ctx.lineTo(width, Math.round(y) + 0.5);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(126, 231, 195, 0.22)";
  ctx.beginPath();
  ctx.arc(width * 0.84, height * 0.74, width * 0.19, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = Math.max(1, 2 * unit);
  ctx.beginPath();
  ctx.arc(width * 0.2, height * 0.2, width * 0.14, 0, Math.PI * 2);
  ctx.stroke();

  const cardWidth = width * 0.52;
  const cardHeight = height * 0.34;
  const cardX = width * 0.06;
  const cardY = height * 0.5;
  roundRect(ctx, cardX, cardY, cardWidth, cardHeight, Math.min(28 * unit, cardHeight * 0.08));
  ctx.fillStyle = "rgba(255, 255, 255, 0.09)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
  ctx.lineWidth = Math.max(1, 1.5 * unit);
  ctx.stroke();

  // The caption is sized from the card so it stays balanced in any aspect
  // ratio, from a square icon crop to a full A4 page.
  const padding = cardWidth * 0.075;
  const titleSize = cardWidth * 0.115;
  const subSize = titleSize * 0.4;

  ctx.fillStyle = "#7ee7c3";
  const badgeWidth = cardWidth * 0.19;
  const badgeHeight = Math.max(4, cardHeight * 0.02);
  roundRect(ctx, cardX + padding, cardY + cardHeight * 0.2, badgeWidth, badgeHeight, badgeHeight / 2);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = `800 ${Math.round(titleSize)}px Inter, "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  const spaced = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  if (typeof spaced.letterSpacing === "string") spaced.letterSpacing = `${Math.round(titleSize * 0.08)}px`;
  ctx.fillText("TOOLPIKA", cardX + padding, cardY + cardHeight * 0.5);
  if (typeof spaced.letterSpacing === "string") spaced.letterSpacing = "0px";

  ctx.fillStyle = "rgba(226, 222, 255, 0.86)";
  ctx.font = `500 ${Math.round(subSize)}px Inter, "Segoe UI", Arial, sans-serif`;
  ctx.fillText(
    `Sample artwork · ${Math.round(width)} × ${Math.round(height)} px`,
    cardX + padding,
    cardY + cardHeight * 0.68,
  );

  ctx.fillStyle = "rgba(226, 222, 255, 0.6)";
  ctx.font = `400 ${Math.round(subSize * 0.62)}px Inter, "Segoe UI", Arial, sans-serif`;
  ctx.fillText(
    "Embedded metadata is generated locally for this sample.",
    cardX + padding,
    cardY + cardHeight * 0.82,
  );

  const vignette = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.28,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.78,
  );
  vignette.addColorStop(0, "rgba(10, 10, 20, 0)");
  vignette.addColorStop(1, "rgba(10, 10, 20, 0.42)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}

/** Creates a canvas holding the shared artwork at the requested size. */
export function createSampleCanvas(
  width = SAMPLE_GRAPHIC_WIDTH,
  height = SAMPLE_GRAPHIC_HEIGHT,
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_context");
  drawSampleArtwork(ctx, canvas.width, canvas.height);
  return canvas;
}

/** Canvas to Blob helper that never rejects; it resolves to null instead. */
export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob(resolve, type, quality);
    } catch {
      resolve(null);
    }
  });
}

/* --------------------------------------------------------------------------
 * TIFF / EXIF writer
 * -------------------------------------------------------------------------- */

const TIFF_TYPE_BYTE = 1;
const TIFF_TYPE_ASCII = 2;
const TIFF_TYPE_SHORT = 3;
const TIFF_TYPE_LONG = 4;
const TIFF_TYPE_RATIONAL = 5;

interface TiffEntry {
  tag: number;
  type: number;
  count: number;
  bytes: Uint8Array;
}

function asciiBytes(value: string): Uint8Array {
  const out = new Uint8Array(value.length + 1);
  for (let index = 0; index < value.length; index += 1) out[index] = value.charCodeAt(index) & 0x7f;
  return out;
}

function asciiEntry(tag: number, value: string): TiffEntry {
  const bytes = asciiBytes(value);
  return { tag, type: TIFF_TYPE_ASCII, count: bytes.length, bytes };
}

function byteEntry(tag: number, values: number[]): TiffEntry {
  return { tag, type: TIFF_TYPE_BYTE, count: values.length, bytes: new Uint8Array(values) };
}

function shortEntry(tag: number, values: number[]): TiffEntry {
  const bytes = new Uint8Array(values.length * 2);
  const view = new DataView(bytes.buffer);
  values.forEach((value, index) => view.setUint16(index * 2, value, true));
  return { tag, type: TIFF_TYPE_SHORT, count: values.length, bytes };
}

function longEntry(tag: number, values: number[]): TiffEntry {
  const bytes = new Uint8Array(values.length * 4);
  const view = new DataView(bytes.buffer);
  values.forEach((value, index) => view.setUint32(index * 4, value, true));
  return { tag, type: TIFF_TYPE_LONG, count: values.length, bytes };
}

function rationalEntry(tag: number, values: [number, number][]): TiffEntry {
  const bytes = new Uint8Array(values.length * 8);
  const view = new DataView(bytes.buffer);
  values.forEach(([numerator, denominator], index) => {
    view.setUint32(index * 8, numerator, true);
    view.setUint32(index * 8 + 4, denominator, true);
  });
  return { tag, type: TIFF_TYPE_RATIONAL, count: values.length, bytes };
}

export interface ExifSampleOptions {
  width?: number;
  height?: number;
  make?: string;
  model?: string;
  software?: string;
  description?: string;
  dateTime?: string;
  latitude?: [number, number, number];
  latitudeRef?: string;
  longitude?: [number, number, number];
  longitudeRef?: string;
  altitude?: number;
}

/**
 * Builds a little-endian TIFF block with a populated IFD0, an Exif sub-IFD
 * and a GPS sub-IFD. The tags match what a camera writes, so the EXIF, HEIC
 * and GPS readers all show real values instead of placeholders.
 */
export function buildExifTiff(options: ExifSampleOptions = {}): Uint8Array<ArrayBuffer> {
  const {
    width = SAMPLE_GRAPHIC_WIDTH,
    height = SAMPLE_GRAPHIC_HEIGHT,
    make = "Toolpika",
    model = "Sample Studio",
    software = "Toolpika Canvas Sampler",
    description = "Toolpika sample artwork",
    dateTime = "2026:06:15 12:35:00",
    latitude = [51, 30, 26.4],
    latitudeRef = "N",
    longitude = [73, 59, 24.6],
    longitudeRef = "W",
    altitude = 45,
  } = options;

  const ifd0: TiffEntry[] = [
    asciiEntry(0x010e, description),
    asciiEntry(0x010f, make),
    asciiEntry(0x0110, model),
    shortEntry(0x0112, [1]),
    rationalEntry(0x011a, [[300, 1]]),
    rationalEntry(0x011b, [[300, 1]]),
    shortEntry(0x0128, [2]),
    asciiEntry(0x0131, software),
    asciiEntry(0x0132, dateTime),
    asciiEntry(0x013b, "Toolpika"),
    asciiEntry(0x8298, "Toolpika sample artwork"),
  ];

  const exif: TiffEntry[] = [
    rationalEntry(0x829a, [[1, 125]]),
    rationalEntry(0x829d, [[28, 10]]),
    shortEntry(0x8822, [3]),
    shortEntry(0x8827, [200]),
    { tag: 0x9000, type: 7, count: 4, bytes: new Uint8Array([0x30, 0x32, 0x33, 0x31]) },
    asciiEntry(0x9003, dateTime),
    asciiEntry(0x9004, dateTime),
    rationalEntry(0x9204, [[-1, 3]]),
    shortEntry(0x9207, [5]),
    shortEntry(0x9209, [16]),
    rationalEntry(0x920a, [[35, 1]]),
    longEntry(0xa002, [width]),
    longEntry(0xa003, [height]),
    shortEntry(0xa402, [0]),
    shortEntry(0xa403, [0]),
    shortEntry(0xa405, [35]),
    asciiEntry(0xa434, "Toolpika 35mm f/2.8"),
  ];

  // GPS tags follow the EXIF numbering cameras use: 0x0007 is the time
  // stamp, 0x0008 the satellite count, 0x000d/0x000f the speed and track.
  const gps: TiffEntry[] = [
    byteEntry(0x0000, [2, 3, 0, 0]),
    asciiEntry(0x0001, latitudeRef),
    rationalEntry(0x0002, [
      [latitude[0], 1],
      [latitude[1], 1],
      [Math.round(latitude[2] * 10), 10],
    ]),
    asciiEntry(0x0003, longitudeRef),
    rationalEntry(0x0004, [
      [longitude[0], 1],
      [longitude[1], 1],
      [Math.round(longitude[2] * 10), 10],
    ]),
    byteEntry(0x0005, [0]),
    rationalEntry(0x0006, [[altitude, 1]]),
    rationalEntry(0x0007, [[12, 1], [35, 1], [20, 1]]),
    asciiEntry(0x0008, "12"),
    rationalEntry(0x000b, [[1, 1]]),
    asciiEntry(0x000c, "K"),
    rationalEntry(0x000d, [[3, 1]]),
    asciiEntry(0x000e, "T"),
    rationalEntry(0x000f, [[125, 1]]),
    asciiEntry(0x0010, "T"),
    rationalEntry(0x0011, [[180, 1]]),
    asciiEntry(0x001d, dateTime.slice(0, 10)),
  ];

  // The two sub-IFD pointers live in IFD0, so the directory has to be sized
  // for them before the offsets are known.
  const ifd0Offset = 8;
  const ifd0Count = ifd0.length + 2;
  const exifOffset = ifd0Offset + 2 + ifd0Count * 12 + 4;
  const gpsOffset = exifOffset + 2 + exif.length * 12 + 4;
  const dataOffset = gpsOffset + 2 + gps.length * 12 + 4;

  ifd0.push(longEntry(0x8769, [exifOffset]));
  ifd0.push(longEntry(0x8825, [gpsOffset]));
  ifd0.sort((left, right) => left.tag - right.tag);

  const groups = [ifd0, exif, gps];
  let cursor = dataOffset;
  const placements = new Map<TiffEntry, number>();
  for (const group of groups) {
    for (const entry of group) {
      if (entry.bytes.length <= 4) continue;
      if (cursor % 2 !== 0) cursor += 1;
      placements.set(entry, cursor);
      cursor += entry.bytes.length;
    }
  }

  const tiff = new Uint8Array(cursor);
  const view = new DataView(tiff.buffer);
  tiff[0] = 0x49;
  tiff[1] = 0x49;
  view.setUint16(2, 42, true);
  view.setUint32(4, ifd0Offset, true);

  const writeIfd = (offset: number, entries: TiffEntry[]) => {
    view.setUint16(offset, entries.length, true);
    entries.forEach((entry, index) => {
      const at = offset + 2 + index * 12;
      view.setUint16(at, entry.tag, true);
      view.setUint16(at + 2, entry.type, true);
      view.setUint32(at + 4, entry.count, true);
      if (entry.bytes.length <= 4) {
        tiff.set(entry.bytes, at + 8);
        return;
      }
      const target = placements.get(entry);
      if (target === undefined) return;
      view.setUint32(at + 8, target, true);
      tiff.set(entry.bytes, target);
    });
    view.setUint32(offset + 2 + entries.length * 12, 0, true);
  };

  writeIfd(ifd0Offset, ifd0);
  writeIfd(exifOffset, exif);
  writeIfd(gpsOffset, gps);
  return tiff;
}

/* --------------------------------------------------------------------------
 * ICC profile writer
 * -------------------------------------------------------------------------- */

function fixed16(value: number): number {
  return Math.round(value * 65536);
}

function writeAscii(target: Uint8Array, at: number, value: string): void {
  for (let index = 0; index < value.length; index += 1) target[at + index] = value.charCodeAt(index) & 0x7f;
}

function xyzTag(x: number, y: number, z: number): Uint8Array {
  const bytes = new Uint8Array(16);
  writeAscii(bytes, 0, "XYZ ");
  const view = new DataView(bytes.buffer);
  view.setInt32(4, fixed16(x), false);
  view.setInt32(8, fixed16(y), false);
  view.setInt32(12, fixed16(z), false);
  return bytes;
}

function curveTag(): Uint8Array {
  // curveType: signature, reserved, entry count, then one u8Fixed8 gamma.
  const bytes = new Uint8Array(14);
  writeAscii(bytes, 0, "curv");
  const view = new DataView(bytes.buffer);
  view.setUint32(4, 0, false);
  view.setUint32(8, 1, false);
  view.setUint16(12, 0x0233, false);
  return bytes;
}

function descriptionTag(text: string): Uint8Array {
  const ascii = asciiBytes(text);
  const bytes = new Uint8Array(90 + ascii.length);
  writeAscii(bytes, 0, "desc");
  const view = new DataView(bytes.buffer);
  view.setUint32(8, ascii.length, false);
  bytes.set(ascii, 12);
  return bytes;
}

function copyrightTag(text: string): Uint8Array {
  const ascii = asciiBytes(text);
  const bytes = new Uint8Array(8 + ascii.length);
  writeAscii(bytes, 0, "text");
  bytes.set(ascii, 8);
  return bytes;
}

/**
 * Builds an sRGB-style ICC v2 profile with a real tag table, so the colour
 * checker has a profile to describe and the downloaded .icc file opens in
 * other tools.
 */
export function buildIccProfile(): Uint8Array<ArrayBuffer> {
  const tags: { signature: string; bytes: Uint8Array }[] = [
    { signature: "desc", bytes: descriptionTag("sRGB IEC61966-2.1") },
    { signature: "cprt", bytes: copyrightTag("Public Domain") },
    { signature: "wtpt", bytes: xyzTag(0.9642, 1, 0.8249) },
    { signature: "rXYZ", bytes: xyzTag(0.436, 0.2225, 0.0139) },
    { signature: "gXYZ", bytes: xyzTag(0.3851, 0.7169, 0.0971) },
    { signature: "bXYZ", bytes: xyzTag(0.1431, 0.0606, 0.7141) },
    { signature: "rTRC", bytes: curveTag() },
    { signature: "gTRC", bytes: curveTag() },
    { signature: "bTRC", bytes: curveTag() },
  ];

  const tableSize = 4 + tags.length * 12;
  const dataStart = 128 + tableSize;
  let cursor = dataStart;
  const placements = tags.map((tag) => {
    if (cursor % 4 !== 0) cursor += 1;
    const offset = cursor;
    cursor += tag.bytes.length;
    return offset;
  });

  const profile = new Uint8Array(cursor);
  const view = new DataView(profile.buffer);
  view.setUint32(0, profile.length, false);
  writeAscii(profile, 4, "none");
  profile[8] = 0x02;
  profile[9] = 0x40;
  writeAscii(profile, 12, "mntr");
  writeAscii(profile, 16, "RGB ");
  writeAscii(profile, 20, "XYZ ");
  view.setUint16(24, 2026, false);
  view.setUint16(26, 6, false);
  view.setUint16(28, 15, false);
  view.setUint16(30, 12, false);
  view.setUint16(32, 44, false);
  view.setUint16(34, 30, false);
  writeAscii(profile, 36, "acsp");
  writeAscii(profile, 40, "APPL");
  view.setUint32(44, 0, false);
  writeAscii(profile, 48, "TPKA");
  writeAscii(profile, 52, "Srgb ");
  view.setUint32(64, 0, false);
  view.setInt32(68, fixed16(0.9642), false);
  view.setInt32(72, fixed16(1), false);
  view.setInt32(76, fixed16(0.8249), false);
  writeAscii(profile, 80, "TPKA");
  for (let index = 0; index < 16; index += 1) profile[84 + index] = (index * 37 + 11) & 255;

  view.setUint32(128, tags.length, false);
  tags.forEach((tag, index) => {
    const at = 132 + index * 12;
    writeAscii(profile, at, tag.signature);
    view.setUint32(at + 4, placements[index], false);
    view.setUint32(at + 8, tag.bytes.length, false);
    profile.set(tag.bytes, placements[index]);
  });

  return profile;
}

/* --------------------------------------------------------------------------
 * Container helpers
 * -------------------------------------------------------------------------- */

/** Inserts a JPEG APP segment directly after the SOI marker. */
export function injectJpegSegment(bytes: Uint8Array, marker: number, payload: Uint8Array): Uint8Array<ArrayBuffer> {
  const segment = new Uint8Array(4 + payload.length);
  const view = new DataView(segment.buffer);
  segment[0] = 0xff;
  segment[1] = marker;
  view.setUint16(2, payload.length + 2, false);
  segment.set(payload, 4);
  const out = new Uint8Array(bytes.length + segment.length);
  out.set(bytes.subarray(0, 2), 0);
  out.set(segment, 2);
  out.set(bytes.subarray(2), 2 + segment.length);
  return out;
}

/** Wraps a TIFF block in the JPEG "Exif\\0\\0" APP1 payload. */
export function exifJpegPayload(tiff: Uint8Array): Uint8Array<ArrayBuffer> {
  const payload = new Uint8Array(6 + tiff.length);
  payload[0] = 0x45; // E
  payload[1] = 0x78; // x
  payload[2] = 0x69; // i
  payload[3] = 0x66; // f
  payload[4] = 0;
  payload[5] = 0;
  payload.set(tiff, 6);
  return payload;
}

/** Wraps an ICC profile in the JPEG APP2 "ICC_PROFILE" payload. */
export function iccJpegPayload(profile: Uint8Array): Uint8Array<ArrayBuffer> {
  const payload = new Uint8Array(14 + profile.length);
  writeAscii(payload, 0, "ICC_PROFILE");
  payload[11] = 0;
  payload[12] = 1;
  payload[13] = 1;
  payload.set(profile, 14);
  return payload;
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

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) {
    crc = CRC_TABLE[(crc ^ bytes[index]) & 255] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length, false);
  for (let index = 0; index < 4; index += 1) out[4 + index] = type.charCodeAt(index);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)), false);
  return out;
}

/** Builds a PNG pHYs chunk describing the given dots per inch. */
export function pngPhysChunk(dpi: number): Uint8Array<ArrayBuffer> {
  const perMetre = Math.round((dpi * 1000) / 25.4);
  const data = new Uint8Array(9);
  const view = new DataView(data.buffer);
  view.setUint32(0, perMetre, false);
  view.setUint32(4, perMetre, false);
  data[8] = 1;
  return pngChunk("pHYs", data);
}

/** Inserts a PNG chunk right after the IHDR chunk. */
export function injectPngChunk(bytes: Uint8Array, chunk: Uint8Array): Uint8Array<ArrayBuffer> {
  const insertAt = 33;
  const out = new Uint8Array(bytes.length + chunk.length);
  out.set(bytes.subarray(0, insertAt), 0);
  out.set(chunk, insertAt);
  out.set(bytes.subarray(insertAt), insertAt + chunk.length);
  return out;
}

/* --------------------------------------------------------------------------
 * Ready-made sample files
 * -------------------------------------------------------------------------- */

/** Encodes the shared artwork as a PNG, optionally tagged with a DPI. */
export async function createSamplePngFile(
  dpi = 300,
  fileName = "toolpika-sample.png",
  width = 1500,
  height = 1000,
): Promise<File> {
  const canvas = createSampleCanvas(width, height);
  const blob = await canvasToBlob(canvas, "image/png");
  if (!blob) throw new Error("encode_failed");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return new File([injectPngChunk(bytes, pngPhysChunk(dpi))], fileName, { type: "image/png" });
}

/** Encodes the shared artwork as a JPEG. */
export async function createSampleJpegBytes(quality = 0.92): Promise<Uint8Array<ArrayBuffer>> {
  const canvas = createSampleCanvas(1600, 1000);
  const blob = await canvasToBlob(canvas, "image/jpeg", quality);
  if (!blob) throw new Error("encode_failed");
  return new Uint8Array(await blob.arrayBuffer());
}

/** Encodes the shared artwork as an AVIF when the browser supports it. */
export async function createSampleAvifBytes(): Promise<Uint8Array<ArrayBuffer> | null> {
  const canvas = createSampleCanvas(1600, 1000);
  const blob = await canvasToBlob(canvas, "image/avif", 0.85);
  if (blob && blob.type === "image/avif") {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (bytes.length >= 12 && new TextDecoder().decode(bytes.subarray(4, 12)).startsWith("ftyp")) {
      return bytes;
    }
  }
  // Some browsers decode AVIF but cannot encode it. Serve the same artwork
  // pre-rendered as a real AVIF so the sample stays full size and its metadata
  // inspector reports actual container boxes.
  try {
    const response = await fetch("/samples/toolpika-sample.avif");
    if (response.ok) {
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (bytes.length >= 12 && new TextDecoder().decode(bytes.subarray(4, 12)).startsWith("ftyp")) {
        return bytes;
      }
    }
  } catch {
    // Offline or a strict CSP: the embedded fallback still decodes.
  }
  return null;
}

/** The tiny AVIF used when the browser cannot encode AVIF itself. */
export function createFallbackAvifBytes(): Uint8Array<ArrayBuffer> {
  const binary = atob(AVIF_FALLBACK_BASE64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}
