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
  PdfPills,
  PdfStatus,
  PdfStudioShell,
  usePdfSource,
} from "./pdf-studio-ui";
import {
  createRasterPdf,
  downloadBlob,
  formatBytes,
  getPdfPageCount,
  readFileBytes,
  renderPdfPageImages,
} from "./pdf-studio-utils";

type Status = { tone: "info" | "success" | "error"; message: string } | null;
type Quality = "screen" | "ebook" | "printer";

const PROFILES: Record<Quality, { dpi: number; jpegQuality: number; factor: number }> = {
  screen: { dpi: 72, jpegQuality: 0.55, factor: 0.3 },
  ebook: { dpi: 150, jpegQuality: 0.68, factor: 0.52 },
  printer: { dpi: 300, jpegQuality: 0.78, factor: 0.8 },
};

export default function PdfCompressor() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-compressor");
  const chrome = usePdfUi();
  const pdfError = usePdfErrorMessage();

  const controller = usePdfSource();
  const file = controller.file;
  const [quality, setQuality] = useState<Quality>("ebook");
  const [pageCount, setPageCount] = useState(0);
  const [result, setResult] = useState<{ size: number; bytes: Uint8Array } | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [status, setStatus] = useState<Status>(null);

  const qualityOptions = useMemo(
    () => [
      { value: "screen" as Quality, label: ui.t("levelScreen") },
      { value: "ebook" as Quality, label: ui.t("levelEbook") },
      { value: "printer" as Quality, label: ui.t("levelPrinter") },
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
        setLoading(false);
        setResult(null);
        setStatus(null);
        return;
      }
      setLoading(true);
      setResult(null);
      setStatus(null);
      try {
        const bytes = await readFileBytes(file);
        const count = await getPdfPageCount(bytes);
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

  const profile = PROFILES[quality];
  const originalSize = file?.size ?? 0;
  const estimated = Math.round(originalSize * profile.factor);
  const estimatedDrop = originalSize > 0 ? Math.max(0, Math.round((1 - estimated / originalSize) * 100)) : 0;
  const actualDrop = result && originalSize > 0
    ? Math.max(0, Math.round((1 - result.size / originalSize) * 100))
    : 0;
  const canCompress = Boolean(file) && pageCount > 0 && !loading && !busy;

  const compress = async () => {
    if (!file || !canCompress) return;
    setBusy(true);
    setStatus(null);
    setProgress(ui.t("rendering"));
    try {
      const bytes = await readFileBytes(file);
      // No object URLs here: the rendered pages are packed straight back into
      // a PDF, so keeping a URL alive for every page would only leak memory.
      const rendered = await renderPdfPageImages(
        bytes,
        pageCount,
        profile.dpi / 72,
        "image/jpeg",
        profile.jpegQuality,
        (done, total) => setProgress(ui.t("renderingPage", { done, total })),
      );
      setProgress(ui.t("rebuilding"));
      // The pages were rasterised at dpi/72 pixels per point, so the rebuilt
      // document keeps the original page size instead of the pixel count.
      const output = await createRasterPdf(rendered, profile.dpi / 72);
      setResult({ size: output.byteLength, bytes: output.slice() });
      downloadBlob(new Blob([output.slice()], { type: "application/pdf" }), "compressed.pdf");
      setStatus({
        tone: "success",
        message: ui.t("success", {
          dpi: profile.dpi,
          relation: output.byteLength >= originalSize ? ui.t("relationLarger") : ui.t("relationSmaller"),
        }),
      });
    } catch (error) {
      setStatus({ tone: "error", message: pdfError(error) });
    } finally {
      setProgress("");
      setBusy(false);
    }
  };

  const reset = () => {
    controller.clear();
    setQuality("ebook");
    setPageCount(0);
    setResult(null);
    setLoading(false);
    setBusy(false);
    setProgress("");
    setStatus(null);
  };

  return (
    <PdfStudioShell
      slug="pdf-compressor"
      title={t("pdf-compressor.title")}
      icon="Gauge"
      onSample={controller.loadSample}
      onReset={reset}
      input={
        <ToolPane id="pdf-compressor-input-title" title={ui.t("paneTitle")}>
          <PdfInput controller={controller} />
          {!file ? (
            <PdfDropzone
              controller={controller}
              title={ui.t("dropTitle")}
              hint={ui.t("dropHint")}
            />
          ) : (
            <>
              <PdfDocumentPreview file={file} pageCount={pageCount} onReplace={() => controller.inputRef.current?.click()} ready={Boolean(result)} />
              {result ? (
                <div className="tp-pdf-result-strip">
                  <span>{ui.t("resultLabel")} <b>{formatBytes(result.size)}</b></span>
                  <span>{ui.t("changeLabel")} <b>{actualDrop > 0 ? `-${actualDrop}%` : `+${Math.abs(actualDrop)}%`}</b></span>
                  <span>{ui.t("atLabel")} <b>{profile.dpi} DPI</b></span>
                </div>
              ) : loading ? (
                <PdfStatus message={ui.t("reading")} />
              ) : null}
              <p className="tp-pdf-inline-note">{ui.t("warning")}</p>
            </>
          )}
        </ToolPane>
      }
      controls={
        <PdfControlRail
          footer={
            <div className="flex flex-col gap-2">
              <PdfDownload
                label={ui.t("action")}
                disabled={!canCompress}
                busy={busy}
                onClick={() => void compress()}
              />
              {result ? (
                <PdfDownload
                  label={chrome.download}
                  disabled={busy}
                  onClick={() => downloadBlob(new Blob([result.bytes.slice()], { type: "application/pdf" }), "compressed.pdf")}
                />
              ) : null}
            </div>
          }
        >
          <PdfPills
            label={ui.t("levelLabel")}
            value={quality}
            options={qualityOptions}
            onChange={(value) => { setQuality(value); setResult(null); }}
          />

          <PdfField label={ui.t("estimatedLabel")} hint={ui.t("estimatedHint")}>
            <div className="tp-pdf-result-strip">
              <span>
                <b>{formatBytes(originalSize)}</b> → <b>{formatBytes(estimated)}</b> (-{estimatedDrop}%)
              </span>
            </div>
          </PdfField>

          {result ? (
            <PdfField label={ui.t("actualLabel")}>
              <div className="tp-pdf-result-strip">
                <span>
                  <b>{formatBytes(originalSize)}</b> → <b>{formatBytes(result.size)}</b>
                  {" "}
                  <b>{actualDrop > 0 ? `-${actualDrop}%` : `+${Math.abs(actualDrop)}%`}</b>
                </span>
              </div>
            </PdfField>
          ) : null}

          {progress ? <PdfStatus message={progress} /> : null}
          <PdfStatus message={status?.message ?? ""} tone={status?.tone ?? "info"} />
          {!file ? <p className="tp-pdf-inline-note">{ui.t("needFile")}</p> : null}
        </PdfControlRail>
      }
    />
  );
}
