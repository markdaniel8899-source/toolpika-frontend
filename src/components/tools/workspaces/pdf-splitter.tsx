"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolPane } from "../workspace-ui";
import { usePdfErrorMessage, usePdfUi, useToolUi } from "./pdf-i18n";
import {
  PdfControlRail,
  PdfDownload,
  PdfDropzone,
  PdfField,
  PdfInput,
  PdfDocumentPreview,
  PdfSecondary,
  PdfSegments,
  PdfStatus,
  PdfStudioShell,
  usePdfSource,
} from "./pdf-studio-ui";
import {
  createZip,
  downloadBlob,
  formatBytes,
  getPdfPageCount,
  loadPdf,
  pagesToRangeString,
  parsePageRanges,
  readFileBytes,
  renderPdfThumbnails,
  sanitizeFileName,
} from "./pdf-studio-utils";

type Status = { tone: "info" | "success" | "error"; message: string } | null;
type SplitMode = "selected" | "range" | "every";

async function buildPdfFromPages(bytes: Uint8Array, pages: number[]): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const source = await loadPdf(bytes);
  const output = await PDFDocument.create();
  const copied = await output.copyPages(source, pages.map((page) => page - 1));
  for (const page of copied) output.addPage(page);
  return output.save({ useObjectStreams: true });
}

function chunkPages(pageCount: number, size: number): number[][] {
  const groups: number[][] = [];
  for (let start = 1; start <= pageCount; start += size) {
    const group: number[] = [];
    const end = Math.min(start + size, pageCount + 1);
    for (let page = start; page < end; page += 1) group.push(page);
    groups.push(group);
  }
  return groups;
}

export default function PdfSplitter() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-splitter");
  const chrome = usePdfUi();
  const pdfError = usePdfErrorMessage();

  const controller = usePdfSource();
  const file = controller.file;
  const [mode, setMode] = useState<SplitMode>("selected");
  const [pageCount, setPageCount] = useState(0);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [range, setRange] = useState("1-3");
  const [every, setEvery] = useState(2);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const modeOptions = useMemo(
    () => [
      { value: "selected" as SplitMode, label: ui.t("modeSelected") },
      { value: "range" as SplitMode, label: ui.t("modeRange") },
      { value: "every" as SplitMode, label: ui.t("modeEvery") },
    ],
    [ui],
  );

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      // Yield before touching state so the updates land outside the
      // synchronous effect body and React does not see a cascading render.
      await Promise.resolve();
      if (cancelled) return;
      if (!file) {
        setPageCount(0);
        setThumbs([]);
        setSelected([]);
        setLoading(false);
        setStatus(null);
        return;
      }
      setLoading(true);
      setThumbs([]);
      setStatus(null);
      try {
        const bytes = await readFileBytes(file);
        const count = await getPdfPageCount(bytes);
        if (cancelled) return;
        setPageCount(count);
        setSelected(Array.from({ length: count }, (_, index) => index + 1));
        // One pdf.js session for every thumbnail, not one per page.
        const next = await renderPdfThumbnails(bytes, count, 168);
        if (!cancelled) setThumbs(next);
      } catch (error) {
        if (!cancelled) setStatus({ tone: "error", message: pdfError(error) });
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    return () => { cancelled = true; };
  }, [file, pdfError]);

  const rangePages = parsePageRanges(range, pageCount);
  const groupSize = Math.max(1, Math.min(every, Math.max(1, pageCount)));
  const groups = pageCount > 0 ? chunkPages(pageCount, groupSize) : [];
  const targetPages = mode === "selected"
    ? [...selected].sort((a, b) => a - b)
    : mode === "range" ? rangePages : Array.from({ length: pageCount }, (_, index) => index + 1);
  const canSplit = Boolean(file)
    && pageCount > 0
    && !loading
    && !busy
    && (mode !== "selected" || selected.length > 0)
    && (mode !== "range" || rangePages.length > 0);

  const toggle = (page: number) => {
    setSelected((current) => current.includes(page)
      ? current.filter((value) => value !== page)
      : [...current, page].sort((a, b) => a - b));
  };

  const split = async () => {
    if (!file || !canSplit) return;
    setBusy(true);
    setStatus(null);
    try {
      const bytes = await readFileBytes(file);
      const base = sanitizeFileName(file.name);
      if (mode === "every") {
        const entries: { name: string; data: Uint8Array }[] = [];
        for (const group of groups) {
          const data = await buildPdfFromPages(bytes, group);
          entries.push({ name: `${base}-pages-${pagesToRangeString(group)}.pdf`, data });
        }
        const zip = await createZip(entries);
        downloadBlob(new Blob([zip.slice()], { type: "application/zip" }), `${base}-split.zip`);
        setStatus({ tone: "success", message: ui.t("successZip", { count: groups.length }) });
      } else {
        const pages = mode === "selected"
          ? [...selected].sort((a, b) => a - b)
          : parsePageRanges(range, pageCount);
        if (pages.length === 0) {
          setStatus({ tone: "error", message: ui.t("errorNoPages") });
          return;
        }
        const data = await buildPdfFromPages(bytes, pages);
        downloadBlob(
          new Blob([data.slice()], { type: "application/pdf" }),
          `${base}-pages-${pagesToRangeString(pages)}.pdf`,
        );
        setStatus({ tone: "success", message: ui.t("successPdf", { count: pages.length }) });
      }
    } catch (error) {
      setStatus({ tone: "error", message: pdfError(error) });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    controller.clear();
    setMode("selected");
    setPageCount(0);
    setThumbs([]);
    setSelected([]);
    setRange("1-3");
    setEvery(2);
    setLoading(false);
    setBusy(false);
    setStatus(null);
  };

  const pageActive = (page: number) => (
    mode === "selected"
      ? selected.includes(page)
      : mode === "range" ? rangePages.includes(page) : false
  );

  return (
    <PdfStudioShell
      slug="pdf-splitter"
      title={t("pdf-splitter.title")}
      icon="Grid2X2"
      onSample={controller.loadSample}
      onReset={reset}
      input={
        <ToolPane id="pdf-splitter-input-title" title={ui.t("paneTitle")}>
          <PdfInput controller={controller} />
          {!file ? (
            <PdfDropzone
              controller={controller}
              title={ui.t("dropTitle")}
              hint={ui.t("dropHint")}
            />
          ) : (
            <>
              <PdfDocumentPreview file={file} pageCount={pageCount} onReplace={() => controller.inputRef.current?.click()} />
              {loading ? <PdfStatus message={ui.t("rendering")} /> : null}
              {pageCount > 0 ? (
                <div className="tp-pdf-grid">
                  {thumbs.map((src, index) => {
                    const page = index + 1;
                    return (
                      <div
                        className="tp-pdf-page"
                        key={page}
                        data-selected={pageActive(page) ? "true" : undefined}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={src} alt={ui.t("pageLabel", { page })} />
                        {mode === "selected" ? (
                          <input
                            type="checkbox"
                            className="tp-pdf-page-check"
                            checked={selected.includes(page)}
                            aria-label={ui.t("selectPage", { page })}
                            onChange={() => toggle(page)}
                          />
                        ) : null}
                        <div className="tp-pdf-page-label">
                          <span>{ui.t("pageLabel", { page })}</span>
                          {mode === "every" ? (
                            <span>{ui.t("groupLabel", { group: Math.floor(index / groupSize) + 1 })}</span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : null}
            </>
          )}
        </ToolPane>
      }
      controls={
        <PdfControlRail
          footer={
            <PdfDownload
              label={mode === "every" ? ui.t("actionZip") : ui.t("actionPdf")}
              disabled={!canSplit}
              busy={busy}
              onClick={() => void split()}
            />
          }
        >
          <PdfSegments label={ui.t("modeLabel")} value={mode} options={modeOptions} onChange={setMode} />

          {mode === "selected" ? (
            <PdfField
              label={ui.t("selectedLabel")}
              hint={ui.t("selectedHint", { selected: selected.length, total: pageCount })}
            >
              <PdfSecondary onClick={() => setSelected(Array.from({ length: pageCount }, (_, index) => index + 1))} disabled={loading}>
                {ui.t("selectAll")}
              </PdfSecondary>
              <PdfSecondary onClick={() => setSelected([])} disabled={loading}>
                {ui.t("clearSelection")}
              </PdfSecondary>
            </PdfField>
          ) : null}

          {mode === "range" ? (
            <PdfField label={ui.t("rangeLabel")} hint={ui.t("rangeHint", { count: rangePages.length })}>
              <input
                type="text"
                value={range}
                placeholder="1-3, 5"
                onChange={(event) => setRange(event.target.value)}
              />
            </PdfField>
          ) : null}

          {mode === "every" ? (
            <PdfField label={ui.t("everyLabel")} hint={ui.t("everyHint", { count: groups.length })}>
              <input
                type="number"
                min={1}
                max={Math.max(1, pageCount)}
                value={every}
                onChange={(event) => setEvery(Math.max(1, Number(event.target.value) || 1))}
              />
            </PdfField>
          ) : null}

          <div className="tp-pdf-result-strip">
            <span>
              {ui.t("outputLabel")}{" "}
              <b>{mode === "every" ? chrome.files(groups.length) : chrome.pages(targetPages.length)}</b>
            </span>
            <span>{ui.t("sourceLabel")} <b>{formatBytes(file?.size ?? 0)}</b></span>
          </div>
          <PdfStatus message={status?.message ?? ""} tone={status?.tone ?? "info"} />
          {!file ? <p className="tp-pdf-inline-note">{ui.t("needFile")}</p> : null}
        </PdfControlRail>
      }
    />
  );
}
