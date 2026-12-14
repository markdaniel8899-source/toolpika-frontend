"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { ToolPane } from "../workspace-ui";
import { usePdfErrorMessage, useToolUi } from "./pdf-i18n";
import {
  PdfControlRail,
  PdfDownload,
  PdfDropzone,
  PdfField,
  PdfInput,
  PdfMeta,
  PdfSegments,
  PdfSlider,
  PdfStatus,
  PdfStudioShell,
  usePdfSource,
} from "./pdf-studio-ui";
import {
  downloadBlob,
  readFileBytes,
  renderPdfThumbnails,
} from "./pdf-studio-utils";
import {
  clampPlacement,
  clampSignatureWidth,
  DEFAULT_SIGNATURE_WIDTH,
  describeMode,
  hasAlphaChannel,
  isPng,
  placementToBox,
  type Placement,
  type SignatureMode,
} from "./pdf-signature.logic";

interface SignatureImage {
  bytes: Uint8Array;
  width: number;
  height: number;
  url: string;
}

const PAD_WIDTH = 720;
const PAD_HEIGHT = 220;

export default function PdfSignature() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-signature");
  const pdfError = usePdfErrorMessage();

  const controller = usePdfSource();
  const [mode, setMode] = useState<SignatureMode>("draw");
  const [typed, setTyped] = useState("Ada Lovelace");
  const [placement, setPlacement] = useState<Placement>({ x: 0.72, y: 0.86 });
  const [signatureWidth, setSignatureWidth] = useState(DEFAULT_SIGNATURE_WIDTH);
  const [selectedPage, setSelectedPage] = useState(1);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [pageCount, setPageCount] = useState(0);
  const [signature, setSignature] = useState<SignatureImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: "info" | "success" | "error"; message: string } | null>(null);

  const padRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  /* --- Page thumbnails ---------------------------------------------------- */

  useEffect(() => {
    let cancelled = false;
    const file = controller.file;
    if (!file) {
      setThumbs([]);
      setPageCount(0);
      setSelectedPage(1);
      return;
    }
    void (async () => {
      try {
        const bytes = await readFileBytes(file);
        const rendered = await renderPdfThumbnails(bytes, 6, 150);
        if (cancelled) return;
        setThumbs(rendered);
        const { getPdfPageCount } = await import("./pdf-studio-utils");
        const count = await getPdfPageCount(bytes);
        if (!cancelled) setPageCount(count);
      } catch {
        if (!cancelled) setThumbs([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [controller.file]);

  /* --- Signature pad ------------------------------------------------------ */

  const clearPad = useCallback(() => {
    const canvas = padRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, []);

  const padPoint = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = padRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const startStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = padRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    const point = padPoint(event);
    lastPointRef.current = point;
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    ctx.lineTo(point.x + 0.01, point.y);
    ctx.stroke();
  };

  const moveStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = padRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const point = padPoint(event);
    const last = lastPointRef.current;
    if (!last) return;
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(point.x, point.y);
    ctx.stroke();
    lastPointRef.current = point;
  };

  const endStroke = () => {
    drawingRef.current = false;
    lastPointRef.current = null;
  };

  /* --- Building the signature image --------------------------------------- */

  const buildFromPad = useCallback(async (): Promise<SignatureImage | null> => {
    const canvas = padRef.current;
    if (!canvas) return null;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return null;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return { bytes, width: canvas.width, height: canvas.height, url: URL.createObjectURL(blob) };
  }, []);

  const buildFromText = useCallback(async (): Promise<SignatureImage | null> => {
    const label = typed.trim();
    if (!label) return null;
    const canvas = document.createElement("canvas");
    canvas.width = PAD_WIDTH;
    canvas.height = PAD_HEIGHT;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#111827";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    let size = 120;
    ctx.font = `italic ${size}px "Segoe Script", "Brush Script MT", "Apple Chancery", cursive`;
    const measured = ctx.measureText(label).width;
    if (measured > PAD_WIDTH - 40) {
      size = Math.max(28, Math.floor((size * (PAD_WIDTH - 40)) / measured));
      ctx.font = `italic ${size}px "Segoe Script", "Brush Script MT", "Apple Chancery", cursive`;
    }
    ctx.fillText(label, canvas.width / 2, canvas.height / 2);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return null;
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return { bytes, width: canvas.width, height: canvas.height, url: URL.createObjectURL(blob) };
  }, [typed]);

  const loadUpload = useCallback(async (file?: File) => {
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      if (!isPng(bytes)) {
        setStatus({ tone: "error", message: ui.t("errorNotPng") });
        return;
      }
      if (!hasAlphaChannel(bytes)) {
        setStatus({ tone: "error", message: ui.t("errorNoAlpha") });
        return;
      }
      const blob = new Blob([bytes.slice()], { type: "image/png" });
      const image = new Image();
      const url = URL.createObjectURL(blob);
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("decode_failed"));
        image.src = url;
      });
      setSignature({
        bytes,
        width: image.naturalWidth || 1,
        height: image.naturalHeight || 1,
        url,
      });
      setStatus({ tone: "success", message: ui.t("uploadReady") });
    } catch {
      setStatus({ tone: "error", message: ui.t("errorNotPng") });
    }
  }, [ui]);

  useEffect(() => {
    return () => {
      if (signature) URL.revokeObjectURL(signature.url);
    };
  }, [signature]);

  /* --- Dragging the signature on the page --------------------------------- */

  const dragRef = useRef(false);

  const moveSignature = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    setPlacement(
      clampPlacement({
        x: (event.clientX - rect.left) / rect.width,
        y: (event.clientY - rect.top) / rect.height,
      }),
    );
  };

  /* --- Applying the signature --------------------------------------------- */

  const apply = async () => {
    const file = controller.file;
    if (!file) return;

    setBusy(true);
    setStatus(null);
    try {
      let image = signature;
      if (mode === "draw") {
        image = await buildFromPad();
      } else if (mode === "type") {
        image = await buildFromText();
      }
      if (!image || image.bytes.length === 0) {
        setStatus({ tone: "error", message: ui.t("errorEmpty") });
        return;
      }

      const { PDFDocument } = await import("pdf-lib");
      const bytes = await readFileBytes(file);
      const pdfDoc = await PDFDocument.load(bytes.slice());
      const pages = pdfDoc.getPages();
      const page = pages[Math.min(pages.length, Math.max(1, selectedPage)) - 1];
      if (!page) {
        setStatus({ tone: "error", message: ui.t("errorEmpty") });
        return;
      }
      const embedded = await pdfDoc.embedPng(image.bytes.slice());
      const { width: pageWidth, height: pageHeight } = page.getSize();
      const aspect = image.height / Math.max(1, image.width);
      const box = placementToBox(
        placement,
        pageWidth,
        pageHeight,
        signatureWidth,
        signatureWidth * aspect,
      );
      page.drawImage(embedded, {
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
      });

      const saved = await pdfDoc.save({ useObjectStreams: true });
      downloadBlob(new Blob([saved.slice()], { type: "application/pdf" }), "signed.pdf");
      setStatus({ tone: "success", message: ui.t("success") });
    } catch (error) {
      setStatus({ tone: "error", message: pdfError(error) });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    controller.clear();
    setMode("draw");
    setTyped("Ada Lovelace");
    setPlacement({ x: 0.72, y: 0.86 });
    setSignatureWidth(DEFAULT_SIGNATURE_WIDTH);
    setSelectedPage(1);
    setSignature(null);
    setStatus(null);
    clearPad();
  };

  const hasFile = Boolean(controller.file);
  const activeThumb = thumbs[selectedPage - 1] ?? thumbs[0] ?? "";

  const modeOptions = useMemo(
    () => [
      { value: "draw" as SignatureMode, label: ui.t("modeDraw") },
      { value: "type" as SignatureMode, label: ui.t("modeType") },
      { value: "upload" as SignatureMode, label: ui.t("modeUpload") },
    ],
    [ui],
  );

  return (
    <PdfStudioShell
      slug="pdf-signature"
      title={t("pdf-signature.title")}
      icon="Stamp"
      onSample={() => void controller.loadSample()}
      onReset={reset}
      input={
        <ToolPane id="pdf-signature-input-title" title={ui.t("paneTitle")}>
          <PdfInput controller={controller} />
          {!hasFile ? (
            <PdfDropzone controller={controller} title={ui.t("dropTitle")} hint={ui.t("dropHint")} />
          ) : (
            <>
              <PdfMeta parts={[ui.t("pagesLabel", { count: pageCount })]} />
              {thumbs.length > 0 ? (
                <div className="tp-pdf-thumb-grid" style={{ marginTop: 12 }}>
                  {thumbs.map((src, index) => (
                    <button
                      key={index}
                      type="button"
                      className="tp-pdf-thumb"
                      aria-pressed={selectedPage === index + 1}
                      onClick={() => setSelectedPage(index + 1)}
                      style={{
                        borderColor:
                          selectedPage === index + 1 ? "var(--accent-fill)" : undefined,
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt={ui.t("pageLabel", { page: index + 1 })} />
                      <span>{ui.t("pageLabel", { page: index + 1 })}</span>
                    </button>
                  ))}
                </div>
              ) : null}

              {activeThumb ? (
                <div
                  className="tp-pdf-first-preview"
                  style={{ position: "relative", marginTop: 12, touchAction: "none" }}
                  onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    dragRef.current = true;
                    moveSignature(event);
                  }}
                  onPointerMove={moveSignature}
                  onPointerUp={() => {
                    dragRef.current = false;
                  }}
                  onPointerCancel={() => {
                    dragRef.current = false;
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={activeThumb} alt="" style={{ width: "100%", display: "block" }} />
                  <span
                    aria-hidden="true"
                    style={{
                      position: "absolute",
                      left: `${placement.x * 100}%`,
                      top: `${placement.y * 100}%`,
                      transform: "translate(-50%, -50%)",
                      width: `${Math.min(60, (signatureWidth / 595) * 100)}%`,
                      border: "2px dashed var(--accent-fill)",
                      borderRadius: 6,
                      background: "rgba(91, 75, 255, 0.12)",
                      pointerEvents: "none",
                    }}
                  />
                </div>
              ) : null}
              <p className="tp-pdf-hint" style={{ marginTop: 8 }}>
                {ui.t("dragHint")}
              </p>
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
              onClick={() => void apply()}
            />
          }
        >
          <PdfSegments<SignatureMode>
            label={ui.t("modeLabel")}
            value={mode}
            options={modeOptions}
            onChange={setMode}
          />
          <p className="tp-pdf-hint">{describeMode(mode)}</p>

          {mode === "draw" ? (
            <div className="tp-pdf-field">
              <span className="tp-tool-label">{ui.t("padLabel")}</span>
              <canvas
                ref={padRef}
                width={PAD_WIDTH}
                height={PAD_HEIGHT}
                onPointerDown={startStroke}
                onPointerMove={moveStroke}
                onPointerUp={endStroke}
                onPointerLeave={endStroke}
                style={{
                  width: "100%",
                  height: 140,
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background:
                    "linear-gradient(45deg, var(--border) 25%, transparent 25%), linear-gradient(-45deg, var(--border) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--border) 75%), linear-gradient(-45deg, transparent 75%, var(--border) 75%)",
                  backgroundSize: "14px 14px",
                  backgroundPosition: "0 0, 0 7px, 7px -7px, -7px 0",
                  touchAction: "none",
                  cursor: "crosshair",
                }}
              />
              <button
                type="button"
                className="tp-pdf-secondary"
                onClick={clearPad}
                style={{ marginTop: 8 }}
              >
                <Trash2 style={{ width: 13, height: 13 }} />
                {ui.t("clearPad")}
              </button>
            </div>
          ) : null}

          {mode === "type" ? (
            <PdfField label={ui.t("typedLabel")}>
              <input
                type="text"
                value={typed}
                maxLength={40}
                onChange={(event) => setTyped(event.target.value)}
              />
            </PdfField>
          ) : null}

          {mode === "upload" ? (
            <div className="tp-pdf-field">
              <span className="tp-tool-label">{ui.t("uploadLabel")}</span>
              <input
                ref={uploadRef}
                type="file"
                accept="image/png"
                className="tp-pdf-file-input"
                onChange={(event) => void loadUpload(event.target.files?.[0])}
              />
              {signature ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={signature.url}
                  alt={ui.t("uploadLabel")}
                  style={{ maxHeight: 70, marginTop: 8 }}
                />
              ) : null}
            </div>
          ) : null}

          <PdfSlider
            label={ui.t("widthLabel")}
            value={signatureWidth}
            min={40}
            max={600}
            unit=" pt"
            onChange={(value) => setSignatureWidth(clampSignatureWidth(value))}
          />
        </PdfControlRail>
      }
    />
  );
}
