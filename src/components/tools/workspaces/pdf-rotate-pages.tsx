"use client";
/* eslint-disable @next/next/no-img-element */

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { RotateCcw, RotateCw } from "lucide-react";
import { ToolPane } from "../workspace-ui";
import { usePdfErrorMessage, usePdfUi, useToolUi } from "./pdf-i18n";
import {
  PdfControlRail,
  PdfDownload,
  PdfDropzone,
  PdfInput,
  PdfDocumentPreview,
  PdfStatus,
  PdfStudioShell,
  usePdfSource,
} from "./pdf-studio-ui";
import {
  downloadBlob,
  getPdfPageCount,
  loadPdf,
  readFileBytes,
  renderPdfThumbnails,
} from "./pdf-studio-utils";

type Notice = { tone: "info" | "success" | "error"; message: string };

const normalize = (degrees: number) => ((degrees % 360) + 360) % 360;

export default function PdfRotatePages() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-rotate-pages");
  const chrome = usePdfUi();
  const pdfError = usePdfErrorMessage();

  const controller = usePdfSource();

  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [baseRotations, setBaseRotations] = useState<number[]>([]);
  const [rotations, setRotations] = useState<number[]>([]);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    let cancelled = false;
    const file = controller.file;

    const load = async () => {
      // Yield before touching state so the updates land outside the
      // synchronous effect body and React does not see a cascading render.
      await Promise.resolve();
      if (cancelled) return;
      if (!file) {
        setBytes(null);
        setBaseRotations([]);
        setRotations([]);
        setThumbs([]);
        setNotice(null);
        return;
      }

      setBytes(null);
      setBaseRotations([]);
      setRotations([]);
      setThumbs([]);
      setNotice(null);

      const data = await readFileBytes(file);
      const count = await getPdfPageCount(data);
      const doc = await loadPdf(data);
      const bases = Array.from({ length: count }, (_, index) =>
        normalize(doc.getPage(index)?.getRotation().angle ?? 0));
      if (cancelled) return;

      setBytes(data);
      setBaseRotations(bases);
      setRotations(Array.from({ length: count }, () => 0));

      // One pdf.js session for every thumbnail, not one per page.
      const rendered = await renderPdfThumbnails(data, count);
      if (!cancelled) setThumbs(rendered);
    };

    void load().catch((error: unknown) => {
      if (!cancelled) setNotice({ tone: "error", message: pdfError(error) });
    });
    return () => { cancelled = true; };
  }, [controller.file, pdfError]);

  const rotateOne = useCallback((index: number, delta: number) => {
    setRotations((current) => current.map((value, position) =>
      position === index ? normalize(value + delta) : value));
  }, []);

  const rotateAll = useCallback((delta: number) => {
    setRotations((current) => current.map((value) => normalize(value + delta)));
  }, []);

  const handleDownload = async () => {
    if (!bytes || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const { degrees } = await import("pdf-lib");
      const doc = await loadPdf(bytes);
      doc.getPages().forEach((page, index) => {
        page.setRotation(degrees((baseRotations[index] ?? 0) + (rotations[index] ?? 0)));
      });
      const saved = await doc.save({ useObjectStreams: true });
      downloadBlob(new Blob([saved.slice()], { type: "application/pdf" }), "rotated.pdf");
      setNotice({ tone: "success", message: ui.t("success") });
    } catch (error) {
      setNotice({ tone: "error", message: pdfError(error) });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setBytes(null);
    setBaseRotations([]);
    setRotations([]);
    setThumbs([]);
    setBusy(false);
    setNotice(null);
    controller.clear();
  };

  const loading = Boolean(bytes) && thumbs.length < rotations.length;

  return (
    <PdfStudioShell
      slug="pdf-rotate-pages"
      title={t("pdf-rotate-pages.title")}
      icon="RotateCw"
      onSample={() => void controller.loadSample()}
      onReset={reset}
      input={
        <ToolPane id="pdf-rotate-pages-input-title" title={ui.t("paneTitle")}>
          <PdfInput controller={controller} />
          {!controller.file ? (
            <PdfDropzone
              controller={controller}
              title={ui.t("dropTitle")}
              hint={ui.t("dropHint")}
            />
          ) : (
            <>
              <PdfDocumentPreview file={controller.file} pageCount={thumbs.length} onReplace={() => controller.inputRef.current?.click()} />
              <div className="tp-pdf-grid">
                {thumbs.map((thumbnail, index) => (
                  <div
                    className="tp-pdf-page"
                    key={index}
                    data-selected={rotations[index] ? "true" : undefined}
                  >
                    <img
                      src={thumbnail}
                      alt={ui.t("pageLabel", { page: index + 1 })}
                      style={{ transform: `rotate(${rotations[index] ?? 0}deg)` }}
                    />
                    {rotations[index] ? (
                      <span
                        className="tp-tool-badge"
                        data-tone="accent"
                        style={{ position: "absolute", top: 10, left: 10 }}
                      >
                        {rotations[index]}°
                      </span>
                    ) : null}
                    <div className="tp-pdf-page-label">
                      <span>{ui.t("pageLabel", { page: index + 1 })}</span>
                      <b>{rotations[index] ?? 0}°</b>
                    </div>
                    <div className="tp-pdf-page-actions">
                      <button
                        type="button"
                        title={ui.t("rotateLeft")}
                        aria-label={ui.t("rotatePageLeft", { page: index + 1 })}
                        onClick={() => rotateOne(index, -90)}
                      >
                        <RotateCcw style={{ width: 13, height: 13 }} />
                      </button>
                      <button
                        type="button"
                        title={ui.t("rotateRight")}
                        aria-label={ui.t("rotatePageRight", { page: index + 1 })}
                        onClick={() => rotateOne(index, 90)}
                      >
                        <RotateCw style={{ width: 13, height: 13 }} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {loading ? (
                <p className="tp-pdf-inline-note">{ui.t("rendering")}</p>
              ) : null}
            </>
          )}
        </ToolPane>
      }
      controls={
        <PdfControlRail
          footer={
            <PdfDownload
              label={ui.t("action")}
              disabled={rotations.length === 0}
              busy={busy}
              onClick={() => void handleDownload()}
            />
          }
        >
          <div className="tp-pdf-field">
            <span className="tp-tool-label">{ui.t("allPagesLabel")}</span>
            <div className="tp-image-pills">
              <button
                type="button"
                className="tp-image-pill"
                disabled={rotations.length === 0}
                onClick={() => rotateAll(-90)}
              >
                {ui.t("rotateAllLeft")}
              </button>
              <button
                type="button"
                className="tp-image-pill"
                disabled={rotations.length === 0}
                onClick={() => rotateAll(90)}
              >
                {ui.t("rotateAllRight")}
              </button>
              <button
                type="button"
                className="tp-image-pill"
                disabled={rotations.length === 0}
                onClick={() => rotateAll(180)}
              >
                {ui.t("rotate180")}
              </button>
              <button
                type="button"
                className="tp-image-pill"
                disabled={rotations.length === 0}
                onClick={() => setRotations((current) => current.map(() => 0))}
              >
                {chrome.clear}
              </button>
            </div>
          </div>
          <p className="tp-pdf-inline-note">{ui.t("note")}</p>
          <PdfStatus message={notice?.message ?? ""} tone={notice?.tone ?? "info"} />
        </PdfControlRail>
      }
    />
  );
}
