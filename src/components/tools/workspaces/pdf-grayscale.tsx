"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolPane } from "../workspace-ui";
import { usePdfErrorMessage, useToolUi } from "./pdf-i18n";
import {
  PdfControlRail,
  PdfDownload,
  PdfDocumentPreview,
  PdfDropzone,
  PdfInput,
  PdfLoadingBar,
  PdfMeta,
  PdfSegments,
  PdfSlider,
  PdfStatus,
  PdfStudioShell,
  usePdfSource,
} from "./pdf-studio-ui";
import {
  createRasterPdf,
  downloadBlob,
  formatBytes,
  getPdfPageCount,
  getPdfjs,
  readFileBytes,
} from "./pdf-studio-utils";
import {
  applyContrast,
  applyGrayscale,
  applyThreshold,
  describeContrast,
  type ContrastMode,
} from "./pdf-grayscale.logic";

type Status = { tone: "info" | "success" | "error"; message: string };
type OutputMode = "grayscale" | "bw";

const RENDER_SCALE = 2;

/** The pdf.js page object, worked out from the dynamic import. */
type PdfjsModule = Awaited<ReturnType<typeof getPdfjs>>;
type PdfDocumentProxy = Awaited<ReturnType<PdfjsModule["getDocument"]>["promise"]>;
type PdfPageProxy = Awaited<ReturnType<PdfDocumentProxy["getPage"]>>;

export default function PdfGrayscale() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-grayscale");
  const pdfError = usePdfErrorMessage();

  const controller = usePdfSource();
  const [pageCount, setPageCount] = useState(0);
  const [mode, setMode] = useState<OutputMode>("grayscale");
  const [contrast, setContrast] = useState<ContrastMode>("none");
  const [quality, setQuality] = useState(92);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<Status | null>(null);
  const [outputBytes, setOutputBytes] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const file = controller.file;
    if (!file) {
      setPageCount(0);
      setOutputBytes(0);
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

  /** Renders one page and turns its pixels into grey. */
  const renderPage = useCallback(
    async (
      page: PdfPageProxy,
    ): Promise<{ blob: Blob; width: number; height: number }> => {
      const viewport = page.getViewport({ scale: RENDER_SCALE });
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(viewport.width));
      canvas.height = Math.max(1, Math.round(viewport.height));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("canvas");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, viewport, background: "#ffffff" }).promise;

      const image = context.getImageData(0, 0, canvas.width, canvas.height);
      applyGrayscale(image.data);
      applyContrast(image.data, contrast);
      if (mode === "bw") applyThreshold(image.data, 160);
      context.putImageData(image, 0, 0);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality / 100),
      );
      if (!blob) throw new Error("encode");
      page.cleanup();
      return { blob, width: canvas.width, height: canvas.height };
    },
    [contrast, mode, quality],
  );

  const convert = async () => {
    const file = controller.file;
    if (!file) return;
    setBusy(true);
    setProgress(4);
    setStatus(null);
    try {
      const bytes = await readFileBytes(file);
      const pdfjs = await getPdfjs();
      const task = pdfjs.getDocument({ data: bytes.slice(), disableFontFace: true });
      const doc = await task.promise;
      const rendered: { blob: Blob; width: number; height: number }[] = [];
      for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
        const page = await doc.getPage(pageNumber);
        rendered.push(await renderPage(page));
        setProgress(10 + Math.round((pageNumber / doc.numPages) * 80));
        setStatus({ tone: "info", message: ui.t("progress", { done: pageNumber, total: doc.numPages }) });
      }
      await task.destroy();

      const output = await createRasterPdf(rendered, RENDER_SCALE);
      setProgress(98);
      setOutputBytes(output.length);
      downloadBlob(new Blob([output.slice()], { type: "application/pdf" }), "grayscale.pdf");
      setStatus({ tone: "success", message: ui.t("success") });
    } catch (error) {
      setStatus({ tone: "error", message: pdfError(error) });
    } finally {
      setBusy(false);
      window.setTimeout(() => setProgress(0), 600);
    }
  };

  const reset = () => {
    controller.clear();
    setPageCount(0);
    setMode("grayscale");
    setContrast("none");
    setQuality(92);
    setOutputBytes(0);
    setStatus(null);
  };

  const hasFile = Boolean(controller.file);
  const sourceBytes = controller.file?.size ?? 0;
  const comparison = useMemo(() => {
    const saved = sourceBytes - outputBytes;
    return {
      savedBytes: saved,
      changePercent: sourceBytes > 0 ? Math.round((saved / sourceBytes) * 1000) / 10 : 0,
    };
  }, [sourceBytes, outputBytes]);

  const modeOptions = useMemo(
    () => [
      { value: "grayscale" as OutputMode, label: ui.t("modeGrayscale") },
      { value: "bw" as OutputMode, label: ui.t("modeBw") },
    ],
    [ui],
  );

  const contrastOptions = useMemo(
    () => [
      { value: "none" as ContrastMode, label: ui.t("contrastNone") },
      { value: "soft" as ContrastMode, label: ui.t("contrastSoft") },
      { value: "strong" as ContrastMode, label: ui.t("contrastStrong") },
    ],
    [ui],
  );

  return (
    <PdfStudioShell
      slug="pdf-grayscale"
      title={t("pdf-grayscale.title")}
      icon="Contrast"
      onSample={() => void controller.loadSample()}
      onReset={reset}
      input={
        <ToolPane id="pdf-grayscale-input-title" title={ui.t("paneTitle")}>
          <PdfInput controller={controller} />
          {!hasFile ? (
            <PdfDropzone controller={controller} title={ui.t("dropTitle")} hint={ui.t("dropHint")} />
          ) : (
            <>
              <PdfMeta
                parts={[ui.t("pagesLabel", { count: pageCount }), formatBytes(sourceBytes)]}
              />
              <PdfDocumentPreview file={controller.file} pageCount={pageCount} max={6} />
            </>
          )}
          {outputBytes > 0 ? (
            <div className="tp-pdf-result-strip">
              <span>{ui.t("beforeLabel")}: {formatBytes(sourceBytes)}</span>
              <span>{ui.t("afterLabel")}: {formatBytes(outputBytes)}</span>
              <b>
                {comparison.savedBytes >= 0
                  ? ui.t("savedLabel", { percent: Math.abs(comparison.changePercent) })
                  : ui.t("grewLabel", { percent: Math.abs(comparison.changePercent) })}
              </b>
            </div>
          ) : null}
          {busy ? <PdfLoadingBar progress={progress} label={ui.t("progressLabel")} /> : null}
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
          <PdfSegments<OutputMode>
            label={ui.t("modeLabel")}
            value={mode}
            options={modeOptions}
            onChange={setMode}
          />
          <PdfSegments<ContrastMode>
            label={ui.t("contrastLabel")}
            value={contrast}
            options={contrastOptions}
            onChange={setContrast}
          />
          <p className="tp-pdf-hint">{describeContrast(contrast)}</p>
          <PdfSlider
            label={ui.t("qualityLabel")}
            value={quality}
            min={40}
            max={100}
            unit="%"
            onChange={setQuality}
          />
          <p className="tp-pdf-hint">{ui.t("qualityHint")}</p>
        </PdfControlRail>
      }
    />
  );
}
