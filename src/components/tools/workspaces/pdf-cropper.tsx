"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Crop, Scissors } from "lucide-react";
import { ToolPane } from "../workspace-ui";
import { usePdfErrorMessage, useToolUi } from "./pdf-i18n";
import {
  PdfControlRail,
  PdfDownload,
  PdfDropzone,
  PdfField,
  PdfInput,
  PdfLoadingBar,
  PdfMeta,
  PdfPills,
  PdfStatus,
  PdfStudioShell,
  usePdfSource,
} from "./pdf-studio-ui";
import {
  downloadBlob,
  readFileBytes,
  renderPdfPage,
  renderPdfThumbnails,
} from "./pdf-studio-utils";
import {
  boxToPdfPoints,
  clampBox,
  CROP_PRESETS,
  describePreset,
  trimContentBox,
  type Box,
} from "./pdf-cropper.logic";

type Status = { tone: "info" | "success" | "error"; message: string };

interface PageSize {
  width: number;
  height: number;
}

const PREVIEW_SCALE = 1.5;
const TRIM_SCALE = 2;

export default function PdfCropper() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-cropper");
  const pdfError = usePdfErrorMessage();

  const controller = usePdfSource();
  const [pageCount, setPageCount] = useState(0);
  const [sizes, setSizes] = useState<PageSize[]>([]);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [thumbsLoading, setThumbsLoading] = useState(false);
  const [selectedPage, setSelectedPage] = useState(1);
  const [previewUrl, setPreviewUrl] = useState("");
  const [box, setBox] = useState<Box>({ x: 0, y: 0, width: 0, height: 0 });
  const [presetId, setPresetId] = useState("none");
  const [applyToAll, setApplyToAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);

  const dragRef = useRef<"move" | "resize" | null>(null);
  const startRef = useRef<{ clientX: number; clientY: number; box: Box; width: number; height: number } | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);

  const preset = useMemo(
    () => CROP_PRESETS.find((entry) => entry.id === presetId) ?? CROP_PRESETS[0],
    [presetId],
  );

  const pageSize = sizes[selectedPage - 1] ?? { width: 0, height: 0 };

  /* --- Read the page sizes ------------------------------------------------ */

  useEffect(() => {
    let cancelled = false;
    const file = controller.file;
    if (!file) {
      setPageCount(0);
      setSizes([]);
      setThumbs([]);
      setSelectedPage(1);
      setPreviewUrl("");
      return;
    }
    setThumbsLoading(true);
    void (async () => {
      try {
        const bytes = await readFileBytes(file);
        const { PDFDocument } = await import("pdf-lib");
        const doc = await PDFDocument.load(bytes.slice());
        const collected = doc.getPages().map((page) => {
          const size = page.getSize();
          return { width: size.width, height: size.height };
        });
        const rendered = await renderPdfThumbnails(bytes, Math.min(collected.length, 12), 150);
        if (cancelled) return;
        setSizes(collected);
        setPageCount(collected.length);
        setThumbs(rendered);
        setSelectedPage(1);
      } catch {
        if (!cancelled) setThumbs([]);
      } finally {
        if (!cancelled) setThumbsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [controller.file]);

  /* --- Render the preview of the selected page ---------------------------- */

  useEffect(() => {
    let cancelled = false;
    const file = controller.file;
    if (!file || selectedPage < 1 || pageSize.width < 1) {
      setPreviewUrl("");
      return;
    }
    void (async () => {
      try {
        const bytes = await readFileBytes(file);
        const rendered = await renderPdfPage(bytes, selectedPage, PREVIEW_SCALE, "image/jpeg", 0.9);
        if (cancelled) return;
        const url = URL.createObjectURL(rendered.blob);
        setPreviewUrl((previous) => {
          if (previous) URL.revokeObjectURL(previous);
          return url;
        });
      } catch {
        if (!cancelled) setPreviewUrl("");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [controller.file, selectedPage, pageSize.width]);

  /* --- Reset the crop box when the page changes --------------------------- */

  useEffect(() => {
    if (pageSize.width < 1 || pageSize.height < 1) return;
    setBox({ x: 0, y: 0, width: pageSize.width, height: pageSize.height });
    setStatus(null);
  }, [selectedPage, pageSize.width, pageSize.height]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  /* --- Dragging the crop box ---------------------------------------------- */

  const beginDrag = (
    event: React.PointerEvent<HTMLElement>,
    kind: "move" | "resize",
  ) => {
    if (pageSize.width < 1) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const surface = surfaceRef.current;
    dragRef.current = kind;
    startRef.current = {
      clientX: event.clientX,
      clientY: event.clientY,
      box,
      width: surface?.getBoundingClientRect().width ?? 1,
      height: surface?.getBoundingClientRect().height ?? 1,
    };
  };

  const moveDrag = (event: React.PointerEvent<HTMLElement>) => {
    const start = startRef.current;
    const kind = dragRef.current;
    if (!start || !kind || pageSize.width < 1) return;
    const deltaX = ((event.clientX - start.clientX) / Math.max(1, start.width)) * pageSize.width;
    const deltaY = ((event.clientY - start.clientY) / Math.max(1, start.height)) * pageSize.height;

    if (kind === "move") {
      setBox(
        clampBox(
          { ...start.box, x: start.box.x + deltaX, y: start.box.y + deltaY },
          pageSize.width,
          pageSize.height,
        ),
      );
      return;
    }

    setBox(
      clampBox(
        { ...start.box, width: start.box.width + deltaX, height: start.box.height + deltaY },
        pageSize.width,
        pageSize.height,
      ),
    );
  };

  const endDrag = () => {
    dragRef.current = null;
    startRef.current = null;
  };

  /* --- Auto trim ---------------------------------------------------------- */

  const autoTrim = async () => {
    const file = controller.file;
    if (!file || pageSize.width < 1) return;
    setBusy(true);
    setStatus(null);
    try {
      const bytes = await readFileBytes(file);
      const rendered = await renderPdfPage(bytes, selectedPage, TRIM_SCALE, "image/png");
      const bitmap = await createImageBitmap(rendered.blob);
      const canvas = document.createElement("canvas");
      canvas.width = rendered.width;
      canvas.height = rendered.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      const image = ctx.getImageData(0, 0, rendered.width, rendered.height);
      const found = trimContentBox(image.data, rendered.width, rendered.height);
      if (!found) {
        setStatus({ tone: "error", message: ui.t("errorBlank") });
        return;
      }
      const scaled: Box = {
        x: found.x / TRIM_SCALE,
        y: found.y / TRIM_SCALE,
        width: found.width / TRIM_SCALE,
        height: found.height / TRIM_SCALE,
      };
      setBox(clampBox(scaled, pageSize.width, pageSize.height));
      setPresetId("none");
      setStatus({ tone: "success", message: ui.t("trimDone") });
    } catch (error) {
      setStatus({ tone: "error", message: pdfError(error) });
    } finally {
      setBusy(false);
    }
  };

  /* --- Apply the crop ----------------------------------------------------- */

  const apply = async () => {
    const file = controller.file;
    if (!file || pageSize.width < 1) return;
    setBusy(true);
    setStatus(null);
    try {
      const { PDFDocument } = await import("pdf-lib");
      const bytes = await readFileBytes(file);
      const source = await PDFDocument.load(bytes.slice());
      const output = await PDFDocument.create();
      const targetIndex = selectedPage - 1;
      const crop = boxToPdfPoints(box, pageSize.width, pageSize.height);

      for (let index = 0; index < source.getPageCount(); index += 1) {
        if (!applyToAll && index !== targetIndex) {
          const [copied] = await output.copyPages(source, [index]);
          output.addPage(copied);
          continue;
        }
        const original = source.getPage(index);
        const size = original.getSize();
        const scaleX = size.width / (pageSize.width || 1);
        const scaleY = size.height / (pageSize.height || 1);
        const pageCrop = index === targetIndex
          ? crop
          : boxToPdfPoints(
              {
                x: box.x * scaleX,
                y: box.y * scaleY,
                width: box.width * scaleX,
                height: box.height * scaleY,
              },
              size.width,
              size.height,
            );
        const targetWidth = preset.width > 0 ? preset.width : pageCrop.width;
        const targetHeight = preset.height > 0 ? preset.height : pageCrop.height;
        const page = output.addPage([targetWidth, targetHeight]);
        // The bounding box selects the part of the original page to keep, and
        // pdf-lib shifts that region to the origin of the embedded page.
        const embedded = await output.embedPage(original, {
          left: pageCrop.x,
          bottom: pageCrop.y,
          right: pageCrop.x + pageCrop.width,
          top: pageCrop.y + pageCrop.height,
        });
        const fit = Math.min(targetWidth / embedded.width, targetHeight / embedded.height);
        const drawWidth = embedded.width * fit;
        const drawHeight = embedded.height * fit;
        page.drawPage(embedded, {
          x: (targetWidth - drawWidth) / 2,
          y: (targetHeight - drawHeight) / 2,
          width: drawWidth,
          height: drawHeight,
        });
      }

      const saved = await output.save({ useObjectStreams: true });
      downloadBlob(new Blob([saved.slice()], { type: "application/pdf" }), "cropped.pdf");
      setStatus({ tone: "success", message: ui.t("success") });
    } catch (error) {
      setStatus({ tone: "error", message: pdfError(error) });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    controller.clear();
    setPageCount(0);
    setSizes([]);
    setThumbs([]);
    setSelectedPage(1);
    setPresetId("none");
    setBox({ x: 0, y: 0, width: 0, height: 0 });
    setStatus(null);
  };

  const hasFile = Boolean(controller.file);
  const boxStyle = useMemo(() => {
    if (pageSize.width < 1 || pageSize.height < 1) return undefined;
    return {
      position: "absolute" as const,
      left: `${(box.x / pageSize.width) * 100}%`,
      top: `${(box.y / pageSize.height) * 100}%`,
      width: `${(box.width / pageSize.width) * 100}%`,
      height: `${(box.height / pageSize.height) * 100}%`,
      border: "2px solid var(--accent-fill)",
      background: "rgba(91, 75, 255, 0.14)",
      borderRadius: 4,
      cursor: "move",
      touchAction: "none",
    };
  }, [box, pageSize.width, pageSize.height]);

  return (
    <PdfStudioShell
      slug="pdf-cropper"
      title={t("pdf-cropper.title")}
      icon="Crop"
      onSample={() => void controller.loadSample()}
      onReset={reset}
      input={
        <ToolPane id="pdf-cropper-input-title" title={ui.t("paneTitle")}>
          <PdfInput controller={controller} />
          {!hasFile ? (
            <PdfDropzone controller={controller} title={ui.t("dropTitle")} hint={ui.t("dropHint")} />
          ) : (
            <>
              <PdfMeta
                parts={[ui.t("pagesLabel", { count: pageCount }), `${Math.round(pageSize.width)} × ${Math.round(pageSize.height)} pt`]}
              />
              {thumbsLoading ? (
                <PdfLoadingBar progress={72} label={ui.t("loadingLabel")} />
              ) : null}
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
                        borderColor: selectedPage === index + 1 ? "var(--accent-fill)" : undefined,
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt={ui.t("pageLabel", { page: index + 1 })} />
                      <span>{ui.t("pageLabel", { page: index + 1 })}</span>
                    </button>
                  ))}
                </div>
              ) : null}

              {previewUrl ? (
                <div className="tp-crop-quick">
                  <div className="tp-crop-quick-row">
                    <span className="tp-tool-group-title">{ui.t("presetLabel")}</span>
                    <PdfPills
                      label={ui.t("presetLabel")}
                      value={presetId}
                      options={CROP_PRESETS.map((entry) => ({ value: entry.id, label: entry.label }))}
                      onChange={setPresetId}
                    />
                  </div>
                  <div className="tp-crop-quick-row">
                    <label className="tp-tool-check" htmlFor="pdf-cropper-all">
                      <input
                        id="pdf-cropper-all"
                        type="checkbox"
                        checked={applyToAll}
                        onChange={(event) => setApplyToAll(event.target.checked)}
                      />
                      <span>{ui.t("applyAllLabel")}</span>
                    </label>
                    <button
                      type="button"
                      className="tp-pdf-secondary"
                      onClick={() => void apply()}
                      disabled={busy}
                    >
                      <Scissors style={{ width: 13, height: 13 }} />
                      {applyToAll ? ui.t("applyAllAction") : ui.t("action")}
                    </button>
                  </div>
                  <div className="tp-crop-compare">
                    <figure>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={previewUrl} alt={ui.t("beforeLabel")} />
                      <figcaption>{ui.t("beforeLabel")}</figcaption>
                    </figure>
                    <figure>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={previewUrl}
                        alt={ui.t("afterLabel")}
                        style={{
                          objectFit: "cover",
                          objectPosition: "center",
                          clipPath: pageSize.width > 0
                            ? `inset(${(box.y / pageSize.height) * 100}% ${100 - ((box.x + box.width) / pageSize.width) * 100}% ${100 - ((box.y + box.height) / pageSize.height) * 100}% ${(box.x / pageSize.width) * 100}%)`
                            : undefined,
                        }}
                      />
                      <figcaption>{ui.t("afterLabel")}</figcaption>
                    </figure>
                  </div>
                </div>
              ) : null}

              {previewUrl ? (
                <div
                  ref={surfaceRef}
                  style={{ position: "relative", marginTop: 12, touchAction: "none" }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewUrl} alt="" style={{ width: "100%", display: "block" }} />
                  {boxStyle ? (
                    <div
                      style={boxStyle}
                      onPointerDown={(event) => beginDrag(event, "move")}
                      onPointerMove={moveDrag}
                      onPointerUp={endDrag}
                      onPointerCancel={endDrag}
                    >
                      <span
                        role="presentation"
                        onPointerDown={(event) => {
                          event.stopPropagation();
                          beginDrag(event, "resize");
                        }}
                        onPointerMove={moveDrag}
                        onPointerUp={endDrag}
                        onPointerCancel={endDrag}
                        style={{
                          position: "absolute",
                          right: -6,
                          bottom: -6,
                          width: 12,
                          height: 12,
                          borderRadius: 3,
                          background: "var(--accent-fill)",
                          cursor: "nwse-resize",
                        }}
                      />
                    </div>
                  ) : null}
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
              disabled={!hasFile || pageSize.width < 1}
              busy={busy}
              onClick={() => void apply()}
            />
          }
        >
          <PdfPills
            label={ui.t("presetLabel")}
            value={presetId}
            options={CROP_PRESETS.map((entry) => ({ value: entry.id, label: entry.label }))}
            onChange={setPresetId}
          />
          <p className="tp-pdf-hint">{describePreset(preset)}</p>

          <PdfField label={ui.t("sizeLabel")}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input
                type="number"
                value={Math.round(box.width)}
                onChange={(event) =>
                  setBox((current) =>
                    clampBox(
                      { ...current, width: Number(event.target.value) || 0 },
                      pageSize.width || 1,
                      pageSize.height || 1,
                    ),
                  )
                }
              />
              <span>×</span>
              <input
                type="number"
                value={Math.round(box.height)}
                onChange={(event) =>
                  setBox((current) =>
                    clampBox(
                      { ...current, height: Number(event.target.value) || 0 },
                      pageSize.width || 1,
                      pageSize.height || 1,
                    ),
                  )
                }
              />
            </div>
          </PdfField>

          <button
            type="button"
            className="tp-pdf-secondary"
            onClick={() => void autoTrim()}
            disabled={!hasFile || busy}
          >
            <Scissors style={{ width: 13, height: 13 }} />
            {ui.t("trimLabel")}
          </button>
          <p className="tp-pdf-hint">{ui.t("trimHint")}</p>
        </PdfControlRail>
      }
    />
  );
}
