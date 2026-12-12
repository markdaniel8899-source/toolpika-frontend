"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolPane } from "../workspace-ui";
import { usePdfErrorMessage, useToolUi } from "./pdf-i18n";
import {
  PdfControlRail,
  PdfDownload,
  PdfDropzone,
  PdfField,
  PdfInput,
  PdfDocumentPreview,
  PdfSegments,
  PdfSlider,
  PdfStatus,
  PdfStudioShell,
  usePdfSource,
} from "./pdf-studio-ui";
import {
  createZip,
  downloadBlob,
  formatBytes,
  getPdfPageCount,
  readFileBytes,
  renderAllPdfPages,
  sanitizeFileName,
  type PdfRenderedPage,
} from "./pdf-studio-utils";

type Status = { tone: "info" | "success" | "error"; message: string } | null;
type Scale = "1" | "2" | "3";

const SCALE_VALUES: Record<Scale, number> = { "1": 1, "2": 2, "3": 3 };

/** Release the object URLs of the batch that is no longer on screen. */
function revokeUrls(ref: { current: string[] }) {
  for (const url of ref.current) URL.revokeObjectURL(url);
  ref.current = [];
}

export default function PdfToJpg() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-to-jpg");
  const pdfError = usePdfErrorMessage();

  const controller = usePdfSource();
  const file = controller.file;
  const [scale, setScale] = useState<Scale>("2");
  const [quality, setQuality] = useState(85);
  const [pageCount, setPageCount] = useState(0);
  const [pages, setPages] = useState<PdfRenderedPage[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [status, setStatus] = useState<Status>(null);

  const scaleOptions = useMemo(
    () => [
      { value: "1" as Scale, label: ui.t("scale1") },
      { value: "2" as Scale, label: ui.t("scale2") },
      { value: "3" as Scale, label: ui.t("scale3") },
    ],
    [ui],
  );

  // Only the URLs of the batch that is on screen are alive. Re-rendering
  // releases the previous batch instead of stacking object URLs forever.
  const allUrlsRef = useRef<string[]>([]);
  useEffect(() => () => revokeUrls(allUrlsRef), []);

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      // Yield before touching state so the updates land outside the
      // synchronous effect body and React does not see a cascading render.
      await Promise.resolve();
      if (cancelled) return;
      if (!file) {
        setPageCount(0);
        setPages([]);
        setLoading(false);
        setStatus(null);
        return;
      }
      setLoading(true);
      setPages([]);
      // The previous render is gone from the screen, so its URLs can go too.
      revokeUrls(allUrlsRef);
      setStatus(null);
      try {
        const count = await getPdfPageCount(await readFileBytes(file));
        if (!cancelled) setPageCount(count);
      } catch (error) {
        if (!cancelled) setStatus({ tone: "error", message: pdfError(error) });
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void run();
    return () => { cancelled = true; };
  }, [file, pdfError]);

  const canRender = Boolean(file) && pageCount > 0 && !loading && !busy;
  const totalSize = pages.reduce((sum, page) => sum + page.blob.size, 0);

  const releaseUrls = () => {
    revokeUrls(allUrlsRef);
  };

  const renderPages = async () => {
    if (!file || !canRender) return;
    setBusy(true);
    setStatus(null);
    setProgress(ui.t("renderingFirst"));
    try {
      const bytes = await readFileBytes(file);
      const rendered = await renderAllPdfPages(
        bytes,
        pageCount,
        SCALE_VALUES[scale],
        "image/jpeg",
        quality / 100,
        (done, total) => setProgress(ui.t("renderingPage", { done, total })),
      );
      releaseUrls();
      allUrlsRef.current = rendered.map((page) => page.url);
      setPages(rendered);
      setStatus({ tone: "success", message: ui.t("success", { count: rendered.length }) });
    } catch (error) {
      setStatus({ tone: "error", message: pdfError(error) });
    } finally {
      setProgress("");
      setBusy(false);
    }
  };

  const fileName = (page: number) => `${sanitizeFileName(file?.name ?? "document")}-page-${String(page).padStart(2, "0")}.jpg`;

  const downloadZip = async () => {
    if (pages.length === 0 || busy) return;
    setBusy(true);
    setStatus(null);
    try {
      const entries = await Promise.all(pages.map(async (page) => ({
        name: fileName(page.page),
        data: new Uint8Array(await page.blob.arrayBuffer()),
      })));
      const zip = await createZip(entries);
      downloadBlob(new Blob([zip.slice()], { type: "application/zip" }), `${sanitizeFileName(file?.name ?? "document")}-jpg.zip`);
      setStatus({ tone: "success", message: ui.t("successZip", { count: entries.length }) });
    } catch {
      setStatus({ tone: "error", message: ui.t("errorZip") });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    releaseUrls();
    setPages([]);
    controller.clear();
    setScale("2");
    setQuality(85);
    setPageCount(0);
    setLoading(false);
    setBusy(false);
    setProgress("");
    setStatus(null);
  };

  return (
    <PdfStudioShell
      slug="pdf-to-jpg"
      title={t("pdf-to-jpg.title")}
      icon="FileImage"
      onSample={controller.loadSample}
      onReset={reset}
      input={
        <ToolPane id="pdf-to-jpg-input-title" title={ui.t("paneTitle")}>
          <PdfInput controller={controller} />
          {!file ? (
            <PdfDropzone
              controller={controller}
              title={ui.t("dropTitle")}
              hint={ui.t("dropHint")}
            />
          ) : (
            <>
              <PdfDocumentPreview file={file} pageCount={pageCount} onReplace={() => controller.inputRef.current?.click()} ready={pages.length > 0} />
              {pages.length > 0 ? (
                <div className="tp-pdf-preview-list">
                  {pages.map((page) => (
                    <div className="tp-pdf-preview-card" key={page.page}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={page.url} alt={ui.t("pageAlt", { page: page.page })} />
                      <div>
                        <span>{ui.t("pageLabel", { page: page.page })}</span>
                        <button type="button" onClick={() => downloadBlob(page.blob, fileName(page.page))}>
                          {ui.t("downloadOne")}
                        </button>
                      </div>
                      <small className="tp-pdf-inline-note">{formatBytes(page.blob.size)}</small>
                    </div>
                  ))}
                </div>
              ) : loading ? (
                <PdfStatus message={ui.t("reading")} />
              ) : (
                <p className="tp-pdf-inline-note">{ui.t("emptyHint")}</p>
              )}
            </>
          )}
        </ToolPane>
      }
      controls={
        <PdfControlRail
          footer={
            <div className="flex flex-col gap-2">
              <PdfDownload
                label={pages.length > 0 ? ui.t("actionRerender") : ui.t("actionRender")}
                disabled={!canRender}
                busy={busy}
                onClick={() => void renderPages()}
              />
              {pages.length > 0 ? (
                <PdfDownload
                  label={ui.t("actionZip", { count: pages.length })}
                  disabled={busy}
                  onClick={() => void downloadZip()}
                />
              ) : null}
            </div>
          }
        >
          <PdfSegments label={ui.t("scaleLabel")} value={scale} options={scaleOptions} onChange={setScale} />
          <PdfSlider
            label={ui.t("qualityLabel")}
            value={quality}
            min={40}
            max={100}
            step={1}
            unit="%"
            onChange={setQuality}
          />
          <PdfField label={ui.t("outputLabel")} hint={ui.t("outputHint")}>
            <div className="tp-pdf-result-strip">
              <span>{ui.t("pagesLabel")} <b>{pages.length || pageCount}</b></span>
              <span>{ui.t("sizeLabel")} <b>{formatBytes(totalSize)}</b></span>
            </div>
          </PdfField>
          {progress ? <PdfStatus message={progress} /> : null}
          <PdfStatus message={status?.message ?? ""} tone={status?.tone ?? "info"} />
          {!file ? <p className="tp-pdf-inline-note">{ui.t("needFile")}</p> : null}
        </PdfControlRail>
      }
    />
  );
}
