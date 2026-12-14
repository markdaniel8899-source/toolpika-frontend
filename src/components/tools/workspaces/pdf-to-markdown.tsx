"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Copy, Download } from "lucide-react";
import { ToolPane } from "../workspace-ui";
import { usePdfErrorMessage, useToolUi } from "./pdf-i18n";
import {
  PdfControlRail,
  PdfDownload,
  PdfDocumentPreview,
  PdfDropzone,
  PdfInput,
  PdfMeta,
  PdfSegments,
  PdfStatus,
  PdfStudioShell,
  usePdfSource,
} from "./pdf-studio-ui";
import {
  downloadBlob,
  getPdfPageCount,
  getPdfjs,
  readFileBytes,
} from "./pdf-studio-utils";
import {
  blocksToHtml,
  blocksToMarkdown,
  buildBlocks,
  countWords,
  type Block,
  type TextItem,
} from "./pdf-to-markdown.logic";

type Status = { tone: "info" | "success" | "error"; message: string };
type OutputFormat = "markdown" | "html";

/** The pdf.js page object, worked out from the dynamic import. */
type PdfjsModule = Awaited<ReturnType<typeof getPdfjs>>;
type PdfDocumentProxy = Awaited<ReturnType<PdfjsModule["getDocument"]>["promise"]>;
type PdfPageProxy = Awaited<ReturnType<PdfDocumentProxy["getPage"]>>;

/** Reads the text runs of a page with the font size attached to each one. */
async function readPageItems(page: PdfPageProxy): Promise<TextItem[]> {
  const content = await page.getTextContent();
  const items: TextItem[] = [];
  for (const item of content.items) {
    if (!("str" in item)) continue;
    const text = item.str ?? "";
    if (text.trim().length === 0) continue;
    const transform = "transform" in item && Array.isArray(item.transform) ? item.transform : [];
    const fontSize = transform.length >= 6
      ? Math.hypot(Number(transform[2] ?? 0), Number(transform[3] ?? 0)) || Math.abs(Number(transform[0] ?? 0))
      : 0;
    const fontName = "fontName" in item && typeof item.fontName === "string" ? item.fontName : "";
    items.push({
      text,
      x: transform.length >= 6 ? Number(transform[4] ?? 0) : 0,
      y: transform.length >= 6 ? Number(transform[5] ?? 0) : 0,
      width: "width" in item && typeof item.width === "number" ? item.width : 0,
      height: fontSize,
      fontSize,
      bold: /bold|black|heavy|semibold/iu.test(fontName),
      hasEOL: "hasEOL" in item ? Boolean(item.hasEOL) : false,
    });
  }
  return items;
}

export default function PdfToMarkdown() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-to-markdown");
  const pdfError = usePdfErrorMessage();

  const controller = usePdfSource();
  const [format, setFormat] = useState<OutputFormat>("markdown");
  const [pageCount, setPageCount] = useState(0);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [copied, setCopied] = useState(false);

  const output = useMemo(
    () => (format === "markdown" ? blocksToMarkdown(blocks) : blocksToHtml(blocks)),
    [blocks, format],
  );

  const words = useMemo(() => countWords(blocks), [blocks]);

  const convert = useCallback(async () => {
    const file = controller.file;
    if (!file) return;
    setBusy(true);
    setStatus(null);
    try {
      const bytes = await readFileBytes(file);
      const pdfjs = await getPdfjs();
      const task = pdfjs.getDocument({ data: bytes.slice(), disableFontFace: true });
      const doc = await task.promise;
      const collected: TextItem[] = [];
      for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
        const page = await doc.getPage(pageNumber);
        const items = await readPageItems(page);
        collected.push(...items);
        page.cleanup();
        setStatus({ tone: "info", message: ui.t("progress", { done: pageNumber, total: doc.numPages }) });
      }
      await task.destroy();
      setPageCount(doc.numPages);
      const built = buildBlocks(collected);
      setBlocks(built);
      setStatus(
        built.length === 0
          ? { tone: "error", message: ui.t("errorEmpty") }
          : { tone: "success", message: ui.t("success", { blocks: built.length }) },
      );
    } catch (error) {
      setStatus({ tone: "error", message: pdfError(error) });
    } finally {
      setBusy(false);
    }
  }, [controller.file, ui]);

  useEffect(() => {
    let cancelled = false;
    const file = controller.file;
    if (!file) {
      setPageCount(0);
      setBlocks([]);
      return;
    }
    void (async () => {
      try {
        const bytes = await readFileBytes(file);
        const count = await getPdfPageCount(bytes);
        if (!cancelled) setPageCount(count);
      } catch {
        if (!cancelled) setPageCount(0);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [controller.file]);

  const copy = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setStatus({ tone: "error", message: ui.t("errorCopy") });
    }
  };

  const download = () => {
    if (!output) return;
    const name = format === "markdown" ? "document.md" : "document.html";
    downloadBlob(new Blob([output], { type: "text/plain;charset=utf-8" }), name);
  };

  const reset = () => {
    controller.clear();
    setFormat("markdown");
    setPageCount(0);
    setBlocks([]);
    setStatus(null);
  };

  const hasFile = Boolean(controller.file);

  const formatOptions = useMemo(
    () => [
      { value: "markdown" as OutputFormat, label: "Markdown" },
      { value: "html" as OutputFormat, label: "HTML" },
    ],
    [],
  );

  return (
    <PdfStudioShell
      slug="pdf-to-markdown"
      title={t("pdf-to-markdown.title")}
      icon="FileText"
      onSample={() => void controller.loadSample()}
      onReset={reset}
      input={
        <ToolPane id="pdf-to-markdown-input-title" title={ui.t("paneTitle")}>
          <PdfInput controller={controller} />
          {!hasFile ? (
            <PdfDropzone controller={controller} title={ui.t("dropTitle")} hint={ui.t("dropHint")} />
          ) : (
            <>
              <PdfMeta
                parts={[ui.t("pagesLabel", { count: pageCount }), ui.t("blocksLabel", { count: blocks.length })]}
              />
              <PdfDocumentPreview file={controller.file} pageCount={pageCount} max={6} />
            </>
          )}
          <PdfStatus message={status?.message ?? ""} tone={status?.tone} />
        </ToolPane>
      }
      controls={
        <PdfControlRail
          footer={
            <PdfDownload
              label={ui.t("action")}
              disabled={!hasFile}
              busy={busy}
              onClick={() => void convert()}
            />
          }
        >
          <PdfSegments<OutputFormat>
            label={ui.t("formatLabel")}
            value={format}
            options={formatOptions}
            onChange={setFormat}
          />
          <p className="tp-pdf-hint">{ui.t("formatHint")}</p>
          {output ? (
            <>
              <div className="tp-pdf-result-strip">
                <span>{ui.t("wordsLabel", { count: words })}</span>
                <span>{ui.t("blocksLabel", { count: blocks.length })}</span>
              </div>
              <div className="tp-pdf-text-output" style={{ maxHeight: 280 }}>
                {output}
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" className="tp-pdf-secondary" onClick={() => void copy()}>
                  <Copy style={{ width: 13, height: 13 }} />
                  {copied ? ui.t("copied") : ui.t("copy")}
                </button>
                <button type="button" className="tp-pdf-secondary" onClick={download}>
                  <Download style={{ width: 13, height: 13 }} />
                  {ui.t("downloadText")}
                </button>
              </div>
            </>
          ) : null}
          <p className="tp-pdf-hint">{ui.t("methodNote")}</p>
        </PdfControlRail>
      }
    />
  );
}
