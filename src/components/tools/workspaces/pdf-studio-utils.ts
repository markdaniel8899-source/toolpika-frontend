/**
 * Shared, browser-only PDF processing primitives.
 *
 * Every function in this module runs locally. The only asynchronous assets are
 * the pdf.js worker (served from /public) and the qpdf WASM binary bundled by
 * @mssio/qpdf-wasm; neither receives document bytes.
 */

import type { PDFDocument } from "pdf-lib";

export const MAX_PDF_BYTES = 50 * 1024 * 1024;

export interface PdfRenderedPage {
  page: number;
  blob: Blob;
  url: string;
  width: number;
  height: number;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Rounded size for limits, where "50 MB" reads better than "50.00 MB". */
export function formatMaxBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes >= 1024 * 1024) return `${Math.round(bytes / (1024 * 1024))} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function sanitizeFileName(name: string): string {
  return name.replace(/\.[^.]+$/u, "").replace(/[^a-z0-9-_]+/giu, "-").replace(/^-|-$/gu, "") || "document";
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function loadPdf(
  bytes: Uint8Array,
  ignoreEncryption = false,
  updateMetadata = true,
): Promise<PDFDocument> {
  const { PDFDocument: PdfLibDocument } = await import("pdf-lib");
  // `updateMetadata` rewrites Producer/Creator on load. The metadata editor
  // reads the original Producer, so it opts out of that rewrite.
  return PdfLibDocument.load(bytes.slice(), { ignoreEncryption, updateMetadata });
}

/**
 * What kind of failure a PDF produced.
 *
 * The browser throws a different error for every broken file, and the raw
 * message ("Invalid PDF structure", "Worker was destroyed", "password
 * required") means nothing to the person holding the file.
 */
export type PdfFailure = "encrypted" | "damaged" | "unknown";

export function classifyPdfFailure(error: unknown): PdfFailure {
  const message = error instanceof Error
    ? `${error.name}: ${error.message}`
    : String(error ?? "");
  if (/password|encrypt/i.test(message)) return "encrypted";
  if (/invalid|damaged|corrupt|structure|xref|header|not a pdf|missing pdf/i.test(message)) {
    return "damaged";
  }
  return "unknown";
}

/** Build a crisp, four-page sample with real vector text and simple diagrams. */
export async function createSamplePdf(): Promise<Uint8Array> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const width = 595.28;
  const height = 841.89;
  const accent = rgb(0.36, 0.29, 0.94);
  const ink = rgb(0.09, 0.1, 0.13);
  const muted = rgb(0.42, 0.44, 0.5);

  const headings = [
    "Private PDF Workflows",
    "Page Geometry",
    "Rasterisation & Compression",
    "Document Security",
  ];
  const bodies = [
    [
      "This sample document was generated in your browser with pdf-lib.",
      "No server rendered these pages and no copy was uploaded anywhere.",
      "Use it to test every local PDF tool on this site.",
    ],
    [
      "A PDF page has a MediaBox that defines its physical dimensions.",
      "A4 measures 595.28 by 841.89 points, where one point is 1/72 inch.",
      "The CropBox can display a smaller region than the MediaBox.",
    ],
    [
      "At 150 DPI an A4 page becomes 1240 by 1754 pixels.",
      "The formula is pixels = points divided by 72, multiplied by DPI.",
      "Lossy JPEG re-encoding removes detail; lossless PNG preserves it.",
    ],
    [
      "PDF permissions are enforced by conforming readers, not by the file.",
      "AES-256 uses revision 6 of the standard security handler.",
      "An owner password controls changes; a user password opens the file.",
    ],
  ];

  for (let index = 0; index < headings.length; index += 1) {
    const page = doc.addPage([width, height]);
    page.drawRectangle({ x: 0, y: height - 8, width, height: 8, color: accent });
    page.drawText("TOOLPIKA SAMPLE DOCUMENT", {
      x: 48, y: height - 48, size: 10, font: bold, color: accent,
    });
    page.drawText(`${String(index + 1).padStart(2, "0")} / 04`, {
      x: width - 84, y: height - 48, size: 10, font: regular, color: muted,
    });
    page.drawText(headings[index], {
      x: 48, y: height - 118, size: 27, font: bold, color: ink, maxWidth: width - 96,
    });
    page.drawLine({
      start: { x: 48, y: height - 140 }, end: { x: width - 48, y: height - 140 },
      thickness: 1, color: rgb(0.83, 0.84, 0.88),
    });

    bodies[index].forEach((line, lineIndex) => {
      page.drawText(line, {
        x: 48,
        y: height - 190 - lineIndex * 34,
        size: 12.5,
        font: regular,
        color: ink,
        maxWidth: width - 96,
      });
    });

    const cardY = 250;
    for (let card = 0; card < 3; card += 1) {
      const x = 48 + card * 170;
      page.drawRectangle({
        x, y: cardY, width: 152, height: 112,
        color: rgb(0.96, 0.96, 0.98),
        borderColor: rgb(0.86, 0.86, 0.92), borderWidth: 1,
      });
      page.drawRectangle({ x: x + 16, y: cardY + 76, width: 42, height: 8, color: accent });
      page.drawText(["LOCAL", "PRIVATE", "PRECISE"][card], {
        x: x + 16, y: cardY + 48, size: 13, font: bold, color: ink,
      });
      page.drawText(`0${card + 1}`, {
        x: x + 16, y: cardY + 20, size: 10, font: regular, color: muted,
      });
    }

    page.drawLine({
      start: { x: 48, y: 76 }, end: { x: width - 48, y: 76 },
      thickness: 1, color: rgb(0.83, 0.84, 0.88),
    });
    page.drawText("Processed locally — generated on demand", {
      x: 48, y: 52, size: 9, font: regular, color: muted,
    });
    page.drawText(String(index + 1), {
      x: width - 60, y: 52, size: 10, font: bold, color: accent,
    });
  }

  doc.setTitle("Toolpika Sample Document");
  doc.setAuthor("Toolpika");
  doc.setSubject("A locally generated PDF for testing document tools");
  doc.setKeywords(["pdf", "sample", "local", "browser"]);
  doc.setCreator("Toolpika PDF Studio");
  return doc.save({ useObjectStreams: true });
}

export async function createSamplePdfFile(name = "toolpika-sample.pdf"): Promise<File> {
  const bytes = await createSamplePdf();
  return new File([bytes.slice()], name, { type: "application/pdf" });
}

export async function readFileBytes(file: File | Blob): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

/** Dynamically import pdf.js and point its worker at our local public asset. */
let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null;
export function getPdfjs(): Promise<typeof import("pdfjs-dist")> {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

/**
 * Open a document and keep the loading task.
 *
 * The task owns the worker, so it has to be destroyed to release the session;
 * the document proxy alone cannot do that.
 */
async function openPdf(bytes: Uint8Array, password?: string) {
  const pdfjs = await getPdfjs();
  const task = pdfjs.getDocument({
    data: bytes.slice(),
    password,
    // The sample and all local files use standard handlers; disabling font
    // fetching guarantees no network request is made for embedded fonts.
    disableFontFace: true,
  });
  const doc = await task.promise;
  return { task, doc };
}

/** Release the pdf.js worker session so a long document does not pile up. */
async function closePdf(session: { task: { destroy: () => Promise<void> } }): Promise<void> {
  try {
    await session.task.destroy();
  } catch {
    // The worker may already be gone; nothing to release.
  }
}

export async function getPdfPageCount(bytes: Uint8Array, password?: string): Promise<number> {
  const session = await openPdf(bytes, password);
  try {
    return session.doc.numPages;
  } finally {
    await closePdf(session);
  }
}

export async function extractPdfText(bytes: Uint8Array): Promise<string[]> {
  const session = await openPdf(bytes);
  const pages: string[] = [];
  try {
    for (let pageNumber = 1; pageNumber <= session.doc.numPages; pageNumber += 1) {
      const page = await session.doc.getPage(pageNumber);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let current = "";
      let lastY: number | null = null;
      for (const item of content.items) {
        if (!("str" in item)) continue;
        const y = "transform" in item && Array.isArray(item.transform) ? Number(item.transform[5]) : 0;
        if (lastY !== null && Math.abs(y - lastY) > 2) {
          if (current.trim()) lines.push(current.trim());
          current = "";
        }
        current += item.str;
        lastY = y;
      }
      if (current.trim()) lines.push(current.trim());
      pages.push(lines.join("\n"));
    }
  } finally {
    await closePdf(session);
  }
  return pages;
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not encode the canvas."))),
      type,
      quality,
    );
  });
}

/** Render one page of an already-open pdf.js document. */
async function renderOpenPage(
  doc: Awaited<ReturnType<typeof openPdf>>["doc"],
  pageNumber: number,
  scale: number,
  type: "image/jpeg" | "image/png",
  quality: number,
): Promise<{ blob: Blob; width: number; height: number }> {
  const page = await doc.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const context = canvas.getContext("2d", { alpha: type === "image/png" });
  if (!context) throw new Error("Canvas is unavailable in this browser.");
  if (type === "image/jpeg") {
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  await page.render({ canvas, viewport, background: type === "image/png" ? undefined : "#ffffff" }).promise;
  const blob = await canvasToBlob(canvas, type, type === "image/jpeg" ? quality : undefined);
  page.cleanup();
  return { blob, width: canvas.width, height: canvas.height };
}

/**
 * Render every page of a document in one pdf.js session.
 *
 * Opening the file once and reusing the session is the difference between a
 * 40-page export that takes a second and one that re-parses the file 40 times.
 */
export async function renderPdfPageImages(
  bytes: Uint8Array,
  pageCount: number,
  scale: number,
  type: "image/jpeg" | "image/png",
  quality = 0.85,
  onProgress?: (done: number, total: number) => void,
): Promise<{ page: number; blob: Blob; width: number; height: number }[]> {
  const session = await openPdf(bytes);
  const output: { page: number; blob: Blob; width: number; height: number }[] = [];
  try {
    const total = Math.max(0, Math.min(pageCount, session.doc.numPages));
    for (let page = 1; page <= total; page += 1) {
      const rendered = await renderOpenPage(session.doc, page, scale, type, quality);
      output.push({ page, ...rendered });
      onProgress?.(page, total);
    }
  } finally {
    await closePdf(session);
  }
  return output;
}

/** Render one page at a chosen pdf.js viewport scale. */
export async function renderPdfPage(
  bytes: Uint8Array,
  pageNumber: number,
  scale: number,
  type: "image/jpeg" | "image/png",
  quality = 0.85,
): Promise<{ blob: Blob; width: number; height: number }> {
  const session = await openPdf(bytes);
  try {
    return await renderOpenPage(session.doc, pageNumber, scale, type, quality);
  } finally {
    await closePdf(session);
  }
}

/**
 * Render every page to an object URL so the result can be shown and saved.
 * The caller owns the URLs and must revoke them.
 */
export async function renderAllPdfPages(
  bytes: Uint8Array,
  pageCount: number,
  scale: number,
  type: "image/jpeg" | "image/png",
  quality = 0.85,
  onProgress?: (done: number, total: number) => void,
): Promise<PdfRenderedPage[]> {
  const images = await renderPdfPageImages(bytes, pageCount, scale, type, quality, onProgress);
  return images.map((image) => ({
    ...image,
    url: URL.createObjectURL(image.blob),
  }));
}

/** Small thumbnail used by the visual page grids. */
export async function renderPdfThumbnail(bytes: Uint8Array, pageNumber: number, targetWidth = 168): Promise<string> {
  const session = await openPdf(bytes);
  try {
    return await renderOpenThumbnail(session.doc, pageNumber, targetWidth);
  } finally {
    await closePdf(session);
  }
}

/** Render one thumbnail of an already-open pdf.js document. */
async function renderOpenThumbnail(
  doc: Awaited<ReturnType<typeof openPdf>>["doc"],
  pageNumber: number,
  targetWidth: number,
): Promise<string> {
  const page = await doc.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const scale = targetWidth / Math.max(1, base.width);
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable in this browser.");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, viewport, background: "#ffffff" }).promise;
  page.cleanup();
  return canvas.toDataURL("image/jpeg", 0.7);
}

/**
 * Render every page thumbnail in one pdf.js session.
 *
 * The page grids show all pages at once, so re-opening the document for each
 * thumbnail made a long PDF feel frozen.
 */
export async function renderPdfThumbnails(
  bytes: Uint8Array,
  pageCount: number,
  targetWidth = 168,
  onProgress?: (done: number, total: number) => void,
): Promise<string[]> {
  const session = await openPdf(bytes);
  const output: string[] = [];
  try {
    const total = Math.max(0, Math.min(pageCount, session.doc.numPages));
    for (let page = 1; page <= total; page += 1) {
      output.push(await renderOpenThumbnail(session.doc, page, targetWidth));
      onProgress?.(page, total);
    }
  } finally {
    await closePdf(session);
  }
  return output;
}

/**
 * Rebuild a PDF from raster images.
 *
 * `scale` is the pdf.js viewport scale the pages were rendered at, so it is
 * the number of pixels per PDF point. The page size is divided by it to get
 * back to real points: a 300 DPI A4 page comes back as 2480 pixels but has to
 * be written as 595 points, or the document prints on a 34-inch sheet.
 */
export async function createRasterPdf(
  rendered: { blob: Blob; width: number; height: number }[],
  scale = 1,
): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const divisor = scale > 0 ? scale : 1;
  for (const item of rendered) {
    const bytes = new Uint8Array(await item.blob.arrayBuffer());
    const image = await doc.embedJpg(bytes);
    const pageWidth = Math.max(1, item.width / divisor);
    const pageHeight = Math.max(1, item.height / divisor);
    const page = doc.addPage([pageWidth, pageHeight]);
    page.drawImage(image, { x: 0, y: 0, width: pageWidth, height: pageHeight });
  }
  return doc.save({ useObjectStreams: true });
}

export function parsePageRanges(value: string, max: number): number[] {
  const pages = new Set<number>();
  const tokens = value.split(/[\s,]+/u).filter(Boolean);
  for (const token of tokens) {
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/u.exec(token);
    if (!match) continue;
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 1 || end < start) continue;
    for (let page = start; page <= Math.min(end, max); page += 1) pages.add(page);
  }
  return Array.from(pages).sort((a, b) => a - b);
}

export function pagesToRangeString(pages: number[]): string {
  if (pages.length === 0) return "";
  const sorted = Array.from(new Set(pages)).sort((a, b) => a - b);
  const groups: string[] = [];
  let start = sorted[0];
  let previous = sorted[0];
  for (const page of sorted.slice(1)) {
    if (page === previous + 1) {
      previous = page;
      continue;
    }
    groups.push(start === previous ? String(start) : `${start}-${previous}`);
    start = page;
    previous = page;
  }
  groups.push(start === previous ? String(start) : `${start}-${previous}`);
  return groups.join(",");
}

export async function createZip(files: { name: string; data: Uint8Array }[]): Promise<Uint8Array> {
  const JSZip = (await import("jszip")).default;
  const zip = new JSZip();
  for (const file of files) zip.file(file.name, file.data);
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE", compressionOptions: { level: 6 } });
}

export async function withQpdf<T>(run: (qpdf: import("@mssio/qpdf-wasm").Qpdf) => Promise<T>): Promise<T> {
  const { createQpdf } = await import("@mssio/qpdf-wasm");
  const qpdf = await createQpdf();
  try {
    return await run(qpdf);
  } finally {
    qpdf.terminate();
  }
}

/** Obvious keyboard or alphabet runs that make a password easy to guess. */
const SEQUENCES = [
  "0123", "1234", "2345", "3456", "4567", "5678", "6789", "9876", "8765",
  "7654", "6543", "5432", "4321", "3210",
  "abcd", "bcde", "cdef", "defg", "efgh", "fghi", "ghij", "hijk", "ijkl",
  "klmn", "lmno", "mnop", "nopq", "opqr", "pqrs", "qrst", "rstu", "stuv",
  "tuvw", "uvwx", "vwxy", "wxyz",
];

/**
 * Score a password from 0 to 4.
 *
 * Length, character variety and the absence of an obvious keyboard run all
 * count. The label is resolved by the caller so it can be translated.
 */
export function passwordStrength(value: string): { score: number } {
  if (!value) return { score: 0 };
  let score = 0;
  if (value.length >= 8) score += 1;
  if (value.length >= 12) score += 1;
  if (/[a-z]/u.test(value) && /[A-Z]/u.test(value)) score += 1;
  if (/\d/u.test(value)) score += 1;
  if (/[^A-Za-z0-9]/u.test(value)) score += 1;
  if (value.length >= 10 && !SEQUENCES.some((run) => value.toLowerCase().includes(run))) score += 1;
  return { score: Math.min(score, 4) };
}
