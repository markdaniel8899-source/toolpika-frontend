"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolBadge, ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  useStudioSource, StudioInput, StudioDrop, StudioStage, StudioDownload,
  StudioImage,
StudioControlRail,
} from "./image-studio-ui";
import { baseName, downloadBlob, formatBytes, type StudioSource } from "./image-studio-utils";

interface MetaRow {
  group: string;
  label: string;
  value: string;
}

interface MetaInfo {
  technical: MetaRow[];
  tags: MetaRow[];
  summary: Record<string, string>;
}

const EMPTY_ROWS: MetaRow[] = [
  { group: "Technical", label: "Dimensions", value: "—" },
  { group: "Technical", label: "Color space", value: "—" },
  { group: "Technical", label: "DPI / PPI", value: "—" },
  { group: "Technical", label: "File size", value: "—" },
];

const PNG_COLOR_TYPES: Record<number, string> = {
  0: "Grayscale",
  2: "RGB",
  3: "Indexed palette",
  4: "Grayscale + alpha",
  6: "RGBA",
};

const EXIF_TAGS: Record<number, string> = {
  0x010e: "Image description",
  0x010f: "Make",
  0x0110: "Model",
  0x0112: "Orientation",
  0x011a: "X resolution",
  0x011b: "Y resolution",
  0x0128: "Resolution unit",
  0x0131: "Software",
  0x0132: "Date/time",
  0x013b: "Artist",
  0x8298: "Copyright",
  0x829a: "Exposure time",
  0x829d: "F-number",
  0x8822: "Exposure program",
  0x8827: "ISO speed",
  0x9003: "Date/time original",
  0x9004: "Date/time digitised",
  0x9204: "Exposure bias",
  0x9209: "Flash",
  0xa002: "Pixel X dimension",
  0xa003: "Pixel Y dimension",
  0xa405: "Focal length in 35mm",
  0xa434: "Lens model",
};

const GPS_TAGS: Record<number, string> = {
  0x0001: "Latitude reference",
  0x0002: "Latitude",
  0x0003: "Longitude reference",
  0x0004: "Longitude",
  0x0005: "Altitude reference",
  0x0006: "Altitude",
  0x001d: "GPS date",
};

const IPTC_TAGS: Record<number, string> = {
  5: "Object name",
  25: "Keywords",
  50: "Location",
  55: "Contact",
  80: "Byline",
  85: "By-line title",
  90: "City",
  95: "State / province",
  100: "Country code",
  101: "Country",
  116: "Copyright notice",
  120: "Caption",
  122: "Writer / editor",
};

function readText(bytes: Uint8Array, start: number, length: number) {
  const safeStart = Math.max(0, Math.min(bytes.length, start));
  const safeLength = Math.max(0, Math.min(length, bytes.length - safeStart, 2048));
  return String.fromCharCode(...bytes.subarray(safeStart, safeStart + safeLength))
    .replace(/\0+$/u, "")
    .trim();
}

function decodeEntities(value: string) {
  return value
    .replace(/&amp;/gu, "&")
    .replace(/&lt;/gu, "<")
    .replace(/&gt;/gu, ">")
    .replace(/&quot;/gu, '"')
    .replace(/&apos;/gu, "'")
    .replace(/&#(\d+);/gu, (_match, code: string) => String.fromCodePoint(Number(code) || 0))
    .trim();
}

function gcd(a: number, b: number): number {
  let left = Math.max(1, Math.round(a));
  let right = Math.max(1, Math.round(b));
  while (right) {
    const next = left % right;
    left = right;
    right = next;
  }
  return left;
}

function tiffBytes(entrySize: number, count: number) {
  return entrySize * count;
}

/** Walk a TIFF IFD and collect readable EXIF/GPS values. */
function parseTiff(bytes: Uint8Array, view: DataView, start: number, tags: MetaRow[]) {
  if (start + 8 > bytes.length) return null;
  const little = readText(bytes, start, 2) === "II";
  const u16 = (offset: number) => view.getUint16(offset, little);
  const u32 = (offset: number) => view.getUint32(offset, little);
  if (u16(start + 2) !== 42) return null;

  const sizeFor = (type: number) => {
    if (type === 3 || type === 8) return 2;
    if (type === 4 || type === 9 || type === 11) return 4;
    if (type === 5 || type === 10 || type === 12) return 8;
    return 1;
  };

  const readValues = (entry: number): string[] => {
    const type = u16(entry + 2);
    const count = u32(entry + 4);
    if (count === 0 || count > 128) return [];
    const unit = sizeFor(type);
    const inline = tiffBytes(unit, count) <= 4;
    const dataStart = inline ? entry + 8 : start + u32(entry + 8);
    if (dataStart < 0 || dataStart >= bytes.length) return [];
    const out: string[] = [];
    for (let index = 0; index < Math.min(count, 8); index += 1) {
      const at = dataStart + index * unit;
      if (at + unit > bytes.length) break;
      if (type === 2) {
        out.push(readText(bytes, dataStart, count));
        break;
      }
      if (type === 3) out.push(String(u16(at)));
      else if (type === 4) out.push(String(u32(at)));
      else if (type === 8) out.push(String(view.getInt16(at, little)));
      else if (type === 9) out.push(String(view.getInt32(at, little)));
      else if (type === 5 || type === 10) {
        const numerator = u32(at);
        const denominator = u32(at + 4);
        const value = denominator === 0 ? 0 : numerator / denominator;
        out.push(Number.isFinite(value) ? value.toFixed(3) : "0");
      } else if (type === 11) out.push(view.getFloat32(at, little).toFixed(3));
      else if (type === 12) out.push(view.getFloat64(at, little).toFixed(3));
      else out.push(String(bytes[at] ?? 0));
    }
    return out;
  };

  let resolutionX = 0;
  let resolutionUnit = 0;
  let exifIfd = 0;
  let gpsIfd = 0;

  const walk = (ifdOffset: number, group: string) => {
    if (ifdOffset < start || ifdOffset + 2 > bytes.length) return;
    const count = u16(ifdOffset);
    for (let index = 0; index < Math.min(count, 100); index += 1) {
      const entry = ifdOffset + 2 + index * 12;
      if (entry + 12 > bytes.length) break;
      const tag = u16(entry);
      const values = readValues(entry);
      const label = (group === "GPS" ? GPS_TAGS[tag] : EXIF_TAGS[tag])
        ?? `Tag 0x${tag.toString(16).toUpperCase().padStart(4, "0")}`;
      if (values.length > 0 && tags.length < 120) {
        tags.push({ group, label, value: values.join(", ").slice(0, 180) });
      }
      if (tag === 0x011a) resolutionX = Number(values[0]) || 0;
      if (tag === 0x0128) resolutionUnit = Number(values[0]) || 0;
      if (tag === 0x8769) exifIfd = start + u32(entry + 8);
      if (tag === 0x8825) gpsIfd = start + u32(entry + 8);
    }
  };

  walk(start + u32(start + 4), "EXIF");
  if (exifIfd) walk(exifIfd, "EXIF");
  if (gpsIfd) walk(gpsIfd, "GPS");

  if (resolutionX > 0 && resolutionUnit !== 3) return { dpi: Math.round(resolutionX) };
  if (resolutionX > 0 && resolutionUnit === 3) return { dpi: Math.round(resolutionX * 2.54) };
  return null;
}

/** IPTC IIM datasets nested in a Photoshop APP13 resource block. */
function parseIim(bytes: Uint8Array, start: number, end: number, tags: MetaRow[]) {
  let position = start;
  while (position + 5 <= end && tags.length < 150) {
    if (bytes[position] !== 0x1c) {
      position += 1;
      continue;
    }
    const dataset = bytes[position + 2] ?? 0;
    position += 3;
    let length = bytes[position] ?? 0;
    position += 1;
    if (length & 0x80) {
      length = ((length & 0x7f) << 8) | (bytes[position] ?? 0);
      position += 1;
    }
    if (length === 0 || position + length > end) break;
    const label = IPTC_TAGS[dataset];
    if (label) {
      tags.push({ group: "IPTC", label, value: readText(bytes, position, Math.min(length, 180)) });
    }
    position += length;
  }
}

function parsePhotoshopIptc(bytes: Uint8Array, view: DataView, payload: number, end: number, tags: MetaRow[]) {
  let position = payload + 12; // "Photoshop 3.0\0"
  while (position + 10 <= end) {
    if (readText(bytes, position, 4) !== "8BIM") break;
    const resourceId = view.getUint16(position + 4, false);
    const nameLength = bytes[position + 8] ?? 0;
    let dataStart = position + 9 + nameLength;
    if ((nameLength & 1) === 0) dataStart += 1;
    const size = view.getUint16(dataStart, false);
    dataStart += 2;
    if (resourceId === 0x0404) {
      parseIim(bytes, dataStart, Math.min(dataStart + size, end), tags);
    }
    position = dataStart + size + (size % 2);
  }
}

function parseXmp(bytes: Uint8Array, tags: MetaRow[]) {
  if (bytes.length > 4_000_000) return;
  const text = new TextDecoder("utf-8").decode(bytes);
  const start = text.indexOf("<x:xmpmeta");
  const close = text.indexOf("</x:xmpmeta>", start);
  if (start < 0 || close < 0) return;
  const block = text.slice(start, close + 12).slice(0, 24_000);
  const pattern = /<([A-Za-z_][\w.-]*:)?([A-Za-z_][\w.-]*)(?:\s[^<>]*?)?>([^<>]{1,180})<\/\1?\2>/gu;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(block)) !== null && tags.length < 180) {
    const value = decodeEntities(match[3] ?? "");
    if (!value || value.length > 140) continue;
    tags.push({ group: "XMP", label: match[2] ?? "Property", value });
  }
}

interface JpegFacts {
  width?: number;
  height?: number;
  depth?: string;
  dpi?: number;
}

function parseJpeg(bytes: Uint8Array, view: DataView, tags: MetaRow[]): JpegFacts {
  const facts: JpegFacts = {};
  let position = 2;
  while (position + 4 <= bytes.length) {
    if (bytes[position] !== 0xff) {
      position += 1;
      continue;
    }
    while (bytes[position] === 0xff) position += 1;
    const marker = bytes[position] ?? 0;
    position += 1;
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (position + 2 > bytes.length) break;
    const length = view.getUint16(position, false);
    if (length < 2) break;
    const payload = position + 2;
    const end = Math.min(bytes.length, position + length);

    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc && length >= 7) {
      facts.depth = `${bytes[payload] ?? 8} bit`;
      facts.height = view.getUint16(payload + 1, false);
      facts.width = view.getUint16(payload + 3, false);
    } else if (marker === 0xe0 && length >= 14 && readText(bytes, payload, 5) === "JFIF") {
      const units = bytes[payload + 7] ?? 0;
      const xDensity = view.getUint16(payload + 8, false);
      if (xDensity > 0) {
        facts.dpi = units === 3 ? Math.round(xDensity * 2.54) : units === 2 ? xDensity : undefined;
      }
    } else if (marker === 0xe1 && readText(bytes, payload, 6) === "Exif\0\0") {
      const exif = parseTiff(bytes, view, payload + 6, tags);
      if (exif?.dpi) facts.dpi = exif.dpi;
    } else if (marker === 0xed && readText(bytes, payload, 12) === "Photoshop 3.0\0") {
      parsePhotoshopIptc(bytes, view, payload, end, tags);
    }
    position += length;
  }
  parseXmp(bytes, tags);
  return facts;
}

async function parseImageMeta(file: File, source: StudioSource): Promise<MetaInfo> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tags: MetaRow[] = [];
  let width = source.image.naturalWidth;
  let height = source.image.naturalHeight;
  let depth = "8 bit";
  let colorSpace = "sRGB";
  let dpi: number | null = null;

  if (bytes[0] === 0x89 && readText(bytes, 1, 3) === "PNG") {
    let position = 8;
    while (position + 12 <= bytes.length) {
      const length = view.getUint32(position, false);
      const type = readText(bytes, position + 4, 4);
      if (length < 0 || position + 12 + length > bytes.length + 4) break;
      if (type === "IHDR" && length >= 13) {
        width = view.getUint32(position + 8, false);
        height = view.getUint32(position + 12, false);
        depth = `${bytes[position + 16] ?? 8} bit`;
        colorSpace = `${PNG_COLOR_TYPES[bytes[position + 17] ?? 2] ?? "PNG"} · sRGB`;
      } else if (type === "pHYs" && length >= 9) {
        const pixelsPerMetre = view.getUint32(position + 8, false);
        if ((bytes[position + 16] ?? 0) === 1 && pixelsPerMetre > 0) {
          dpi = Math.round(pixelsPerMetre * 0.0254);
        }
      } else if ((type === "tEXt" || type === "zTXt") && length > 1) {
        const field = readText(bytes, position + 8, Math.min(length, 220));
        const split = field.indexOf("\0");
        if (split > 0 && tags.length < 150) {
          tags.push({
            group: "PNG text",
            label: field.slice(0, split),
            value: field.slice(split + 1).slice(0, 140),
          });
        }
      }
      position += length + 12;
      if (type === "IEND") break;
    }
    parseXmp(bytes, tags);
  } else if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    const jpeg = parseJpeg(bytes, view, tags);
    width = jpeg.width || width;
    height = jpeg.height || height;
    depth = jpeg.depth || depth;
    dpi = jpeg.dpi ?? null;
    colorSpace = "YCbCr · sRGB display";
  } else if (readText(bytes, 0, 4) === "RIFF" && readText(bytes, 8, 4) === "WEBP") {
    colorSpace = "sRGB (WebP)";
    parseXmp(bytes, tags);
  } else {
    colorSpace = "sRGB";
  }

  const megapixels = (width * height) / 1_000_000;
  const divisor = gcd(width, height);
  const aspect = `${Math.round(width / divisor)}:${Math.round(height / divisor)}`;
  const printSize = dpi && dpi > 0
    ? `${(width / dpi).toFixed(2)} × ${(height / dpi).toFixed(2)} in`
    : "—";

  const technical: MetaRow[] = [
    { group: "Technical", label: "Dimensions", value: `${width} × ${height} px` },
    { group: "Technical", label: "Megapixels", value: `${megapixels.toFixed(2)} MP` },
    { group: "Technical", label: "Aspect ratio", value: aspect },
    { group: "Technical", label: "Color space", value: colorSpace },
    { group: "Technical", label: "Color depth", value: depth },
    { group: "Technical", label: "DPI / PPI", value: dpi ? `${dpi} DPI (tagged)` : "Not tagged" },
    { group: "Technical", label: "Print size", value: printSize },
    { group: "Technical", label: "File size", value: formatBytes(file.size) },
  ];

  return {
    technical,
    tags,
    summary: {
      file: file.name,
      type: file.type || "unknown",
      sizeBytes: String(file.size),
      width: String(width),
      height: String(height),
      megapixels: megapixels.toFixed(3),
      aspectRatio: aspect,
      colorSpace,
      colorDepth: depth,
      dpi: dpi ? String(dpi) : "",
      printSize,
    },
  };
}

function matches(row: MetaRow, query: string) {
  if (!query) return true;
  return `${row.group} ${row.label} ${row.value}`.toLowerCase().includes(query);
}

export default function ImageMetadataViewer() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({ id: "metadata-viewer-file", sample: "photo" });
  const [info, setInfo] = useState<MetaInfo | null>(null);
  const [query, setQuery] = useState("");
  const [sourceKey, setSourceKey] = useState("");

  useEffect(() => {
    if (!studio.source) return;
    const current = studio.source;
    let cancelled = false;
    void parseImageMeta(current.file, current)
      .then((result) => {
        if (!cancelled) setInfo(result);
      })
      .catch(() => {
        if (!cancelled) setInfo(null);
      });
    return () => { cancelled = true; };
  }, [studio.source]);

  // A new file invalidates the metadata and search text of the previous one.
  const nextSourceKey = studio.source?.url ?? "";
  if (nextSourceKey !== sourceKey) {
    setSourceKey(nextSourceKey);
    setInfo(null);
    setQuery("");
  }

  const normalizedQuery = query.trim().toLowerCase();
  const technicalRows = useMemo(
    () => (info?.technical ?? []).filter((row) => matches(row, normalizedQuery)),
    [info, normalizedQuery],
  );
  const tagRows = useMemo(
    () => (info?.tags ?? []).filter((row) => matches(row, normalizedQuery)),
    [info, normalizedQuery],
  );

  const handleDownload = () => {
    if (!studio.source || !info) return;
    const payload = {
      ...info.summary,
      groups: {
        EXIF: info.tags.filter((tag) => tag.group === "EXIF").map(({ label, value }) => ({ label, value })),
        GPS: info.tags.filter((tag) => tag.group === "GPS").map(({ label, value }) => ({ label, value })),
        IPTC: info.tags.filter((tag) => tag.group === "IPTC").map(({ label, value }) => ({ label, value })),
        XMP: info.tags.filter((tag) => tag.group === "XMP").map(({ label, value }) => ({ label, value })),
        "PNG text": info.tags.filter((tag) => tag.group === "PNG text").map(({ label, value }) => ({ label, value })),
      },
    };
    downloadBlob(
      new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
      `${baseName(studio.source.file.name)}-metadata.json`,
    );
  };

  const renderRow = (row: MetaRow) => (
    <div className="tp-studio-meta-row" key={`${row.group}-${row.label}`}>
      <span>{row.group !== "Technical" ? `${row.group} · ` : ""}{row.label}</span>
      <b>{row.value || "—"}</b>
    </div>
  );

  return (
    <ToolShell
      slug="image-metadata-viewer"
      title={tw("image-metadata-viewer.title")}
      icon="Info"
      sampleLabel={tw("image-metadata-viewer.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={() => { studio.clear(); setQuery(""); }}
      bodyClassName="tp-image-body--6-6"
      ribbonNote={tw("image-metadata-viewer.privacyRibbon")}
      input={
        <ToolPane id="metadata-stage-title" title="Preview">
          <StudioInput controller={studio} />
          <StudioStage>
            {!studio.source ? (
              <StudioDrop controller={studio} title={t("dropImageHere")} hint="Drop, browse or press Ctrl+V to paste" />
            ) : (
              <StudioImage src={studio.source.url} alt="Selected image preview" />
            )}
          </StudioStage>
          <ImageMeta parts={studio.source ? [
            { name: studio.source.file.name },
            `${studio.source.image.naturalWidth} × ${studio.source.image.naturalHeight}`,
            formatBytes(studio.source.file.size),
          ] : []} />
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="metadata-options-title"
          title=""
          actions={
            <ToolBadge tone={!studio.source ? "neutral" : info ? "success" : "accent"}>
              {!studio.source ? t("noImage") : studio.busy ? "Reading" : info ? t("ready") : "Parsing"}
            </ToolBadge>
          }
        >
          <StudioControlRail
            footer={
              <StudioDownload label="Download metadata.json" disabled={!studio.source || !info} onClick={handleDownload} />
            }
          >
            <label className="tp-studio-field">
              <span className="tp-tool-label">Filter tags</span>
              <input
                type="search"
                className="tp-field-input"
                value={query}
                placeholder="Dimensions, camera, GPS…"
                aria-label="Filter metadata fields"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>

            <span className="tp-tool-label">Technical</span>
            <div className="tp-studio-table">
              {studio.source ? (technicalRows.length ? technicalRows.map(renderRow) : (
                <div className="tp-studio-meta-row"><span>No matching fields</span><b>—</b></div>
              )) : EMPTY_ROWS.map(renderRow)}
            </div>

            <span className="tp-tool-label" style={{ marginTop: 14 }}>Embedded tags</span>
            <div className="tp-studio-table" style={{ maxHeight: 220 }}>
              {studio.source ? (tagRows.length ? tagRows.map(renderRow) : (
                <div className="tp-studio-meta-row"><span>No EXIF, IPTC or XMP tags found</span><b>—</b></div>
              )) : (
                <div className="tp-studio-meta-row"><span>Load an image to read its tags</span><b>—</b></div>
              )}
            </div>

            <p className="tp-tool-hint">DPI is read from PNG pHYs, JPEG JFIF APP0 or Exif APP1 when present.</p>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
