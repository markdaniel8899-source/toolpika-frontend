"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent as ReactDragEvent, type PointerEvent as ReactPointerEvent } from "react";
import { useTranslations } from "next-intl";
import { Download, FlipHorizontal, FlipVertical, RotateCw, RotateCcw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolBadge, ToolPane, ToolShell, selectClassName } from "../workspace-ui";
import { ImageMeta, ImagePill } from "../image-workspace-ui";
import {
  ACCEPTED_TYPES,
  MAX_CANVAS_SIDE,
  MAX_FILE_BYTES,
  cropBoxPercent,
  cropForPreset,
  extensionForFormat,
  formatBytes,
  initialCropBox,
  isAcceptedType,
  normalizeCropBox,
  outputSize,
  parseFileName,
  type AspectPreset,
  type CropBox,
  type ImageFormat,
  type SourceSize,
} from "./image-cropper.logic";

interface LoadedImage {
  url: string;
  name: string;
  size: number;
  width: number;
  height: number;
}

interface OutputImage {
  url: string;
  blob: Blob;
  size: number;
  width: number;
  height: number;
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

type CropErrorCode = "unsupported" | "tooLarge" | "decodeFailed" | "canvasLimit" | "renderFailed";
type CropShape = "rectangle" | "circle" | "rounded" | "square" | "pill" | "triangle";

async function decodeSource(file: File, url: string): Promise<DecodedImage> {
  if (typeof globalThis.createImageBitmap === "function") {
    try {
      const bitmap = await globalThis.createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // Fall back to an Image element.
    }
  }
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new globalThis.Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("decode_failed"));
    element.src = url;
  });
  return { source: image, width: image.naturalWidth, height: image.naturalHeight, close: () => undefined };
}

function surfaceColor(): string {
  const root = getComputedStyle(document.documentElement);
  return root.getPropertyValue("--surface").trim() || root.getPropertyValue("--background").trim() || "#ffffff";
}

export default function ImageCropper() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");

  const [loaded, setLoaded] = useState<LoadedImage | null>(null);
  const [box, setBox] = useState<CropBox>({ x: 0, y: 0, width: 1, height: 1 });
  const [preset, setPreset] = useState<AspectPreset>("free");
  const [format, setFormat] = useState<ImageFormat>("image/webp");
  const [quality, setQuality] = useState(0.85);
  const [shape, setShape] = useState<CropShape>("rectangle");
  const [rotation, setRotation] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [output, setOutput] = useState<OutputImage | null>(null);
  const [variations, setVariations] = useState<Partial<Record<ImageFormat, Blob>>>({});
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [errorCode, setErrorCode] = useState<CropErrorCode | null>(null);

  const sourceRef = useRef<DecodedImage | null>(null);
  const outputUrlRef = useRef<string | null>(null);
  const renderIdRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    box: CropBox;
    handle: "move" | "se";
  } | null>(null);

  const releaseSource = useCallback(() => {
    if (sourceRef.current) {
      sourceRef.current.close();
      sourceRef.current = null;
    }
  }, []);

  useEffect(() => () => {
    releaseSource();
    if (outputUrlRef.current) URL.revokeObjectURL(outputUrlRef.current);
  }, [releaseSource]);

  useEffect(() => {
    if (!loaded) return;
    return () => URL.revokeObjectURL(loaded.url);
  }, [loaded]);

  const renderCrop = useCallback(
    async (
      nextBox: CropBox,
      nextFormat: ImageFormat,
      nextQuality: number,
      nextShape: CropShape,
      nextRotation = rotation,
      nextFlipH = flipH,
      nextFlipV = flipV,
    ) => {
      const source = sourceRef.current;
      if (!source) return;
      const requestId = ++renderIdRef.current;
      setBusy(true);
      setErrorCode(null);
      try {
        const size = outputSize(nextBox);
        if (size.width > MAX_CANVAS_SIDE || size.height > MAX_CANVAS_SIDE) {
          if (requestId === renderIdRef.current) {
            setErrorCode("canvasLimit");
            setBusy(false);
          }
          return;
        }
        const canvas = document.createElement("canvas");
        canvas.width = size.width;
        canvas.height = size.height;
        const context = canvas.getContext("2d");
        if (!context) {
          if (requestId === renderIdRef.current) {
            setErrorCode("renderFailed");
            setBusy(false);
          }
          return;
        }

        const clipped = nextShape === "circle";
        if (clipped) {
          context.save();
          context.beginPath();
          context.arc(size.width / 2, size.height / 2, Math.min(size.width, size.height) / 2, 0, Math.PI * 2);
          context.clip();
        } else if (nextFormat === "image/jpeg") {
          context.fillStyle = surfaceColor();
          context.fillRect(0, 0, size.width, size.height);
        }

        const transformed = nextRotation !== 0 || nextFlipH || nextFlipV;
        if (transformed) {
          context.save();
          context.translate(size.width / 2, size.height / 2);
          context.rotate((nextRotation * Math.PI) / 180);
          context.scale(nextFlipH ? -1 : 1, nextFlipV ? -1 : 1);
          context.translate(-size.width / 2, -size.height / 2);
        }
        context.drawImage(
          source.source,
          nextBox.x, nextBox.y, size.width, size.height,
          0, 0, size.width, size.height,
        );
        if (transformed) context.restore();
        if (clipped) context.restore();

        const encoded: Partial<Record<ImageFormat, Blob>> = {};
        for (const candidate of ["image/png", "image/jpeg", "image/webp"] as ImageFormat[]) {
          const encodedBlob = await new Promise<Blob | null>((resolve) => {
            canvas.toBlob(resolve, candidate, candidate === "image/png" ? undefined : nextQuality);
          });
          if (encodedBlob) encoded[candidate] = encodedBlob;
        }
        if (requestId !== renderIdRef.current) return;
        const blob = encoded[nextFormat] ?? encoded["image/png"];
        if (!blob) {
          setErrorCode("renderFailed");
          setBusy(false);
          return;
        }
        setVariations(encoded);
        const url = URL.createObjectURL(blob);
        if (outputUrlRef.current) URL.revokeObjectURL(outputUrlRef.current);
        outputUrlRef.current = url;
        setOutput({ url, blob, size: blob.size, ...size });
        setBusy(false);
      } catch {
        if (requestId === renderIdRef.current) {
          setErrorCode("renderFailed");
          setBusy(false);
        }
      }
    },
    [rotation, flipH, flipV],
  );

  const loadFile = useCallback(
    async (candidate: File | undefined) => {
      if (!candidate) return;
      if (!isAcceptedType(candidate.type)) {
        setErrorCode("unsupported");
        return;
      }
      if (candidate.size > MAX_FILE_BYTES) {
        setErrorCode("tooLarge");
        return;
      }
      setErrorCode(null);
      setBusy(true);
      const url = URL.createObjectURL(candidate);
      try {
        const decoded = await decodeSource(candidate, url);
        releaseSource();
        sourceRef.current = decoded;
        const size: SourceSize = { width: decoded.width, height: decoded.height };
        const start = initialCropBox(size, preset);
        setLoaded({ url, name: candidate.name, size: candidate.size, width: decoded.width, height: decoded.height });
        setBox(start);
        setRotation(0);
        setFlipH(false);
        setFlipV(false);
        await renderCrop(start, format, quality, shape, 0, false, false);
      } catch {
        URL.revokeObjectURL(url);
        setErrorCode("decodeFailed");
        setBusy(false);
      }
    },
    [shape, format, preset, quality, releaseSource, renderCrop],
  );

  const updateBox = useCallback(
    (next: CropBox) => {
      if (!loaded) return;
      const normalized = normalizeCropBox(next, { width: loaded.width, height: loaded.height }, preset);
      setBox(normalized);
      void renderCrop(normalized, format, quality, shape);
    },
    [shape, format, loaded, preset, quality, renderCrop],
  );

  const chooseAspect = (value: AspectPreset) => {
    if (!loaded) {
      setPreset(value);
      if (value !== "free") setShape("rectangle");
      return;
    }
    const next = cropForPreset(box, { width: loaded.width, height: loaded.height }, value);
    setPreset(value);
    setBox(next);
    if (value !== "free") setShape("rectangle");
    void renderCrop(next, format, quality, value === "free" ? shape : "rectangle");
  };

  const chooseCircle = () => {
    setPreset("free");
    setShape("circle");
    if (loaded) void renderCrop(box, format, quality, "circle");
  };

  const handleSample = async () => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 480;
      const context = canvas.getContext("2d");
      if (!context) return;
      const gradient = context.createLinearGradient(0, 0, 640, 480);
      gradient.addColorStop(0, "#5b4bff");
      gradient.addColorStop(1, "#8a7cff");
      context.fillStyle = gradient;
      context.fillRect(0, 0, 640, 480);
      context.fillStyle = "#ffffff";
      context.font = "600 30px sans-serif";
      context.fillText("Toolpika sample image", 56, 250);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (blob) await loadFile(new File([blob], "toolpika-sample.png", { type: "image/png" }));
    } catch {
      setErrorCode("decodeFailed");
    }
  };

  const handleReset = () => {
    renderIdRef.current += 1;
    setLoaded(null);
    setBox({ x: 0, y: 0, width: 1, height: 1 });
    setPreset("free");
    setFormat("image/webp");
    setQuality(0.85);
    setShape("rectangle");
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setOutput(null);
    setVariations({});
    setErrorCode(null);
    setDragging(false);
    releaseSource();
  };

  const errorMessage = errorCode
    ? errorCode === "unsupported"
      ? tw("image-cropper.errorUnsupported")
      : errorCode === "tooLarge"
        ? tw("image-cropper.errorTooLarge")
        : errorCode === "decodeFailed"
          ? tw("image-cropper.errorDecode")
          : errorCode === "canvasLimit"
            ? tw("image-cropper.errorCanvasLimit")
            : tw("image-cropper.errorRender")
    : "";

  const percent = loaded ? cropBoxPercent(box, { width: loaded.width, height: loaded.height }) : null;
  const downloadName = `${loaded ? parseFileName(loaded.name).base || tw("image-cropper.defaultFileName") : tw("image-cropper.defaultFileName")}-crop.${extensionForFormat(format)}`;

  const startDrag = (event: ReactPointerEvent<HTMLElement>, handle: "move" | "se") => {
    if (!loaded) return;
    event.stopPropagation();
    dragRef.current = { startX: event.clientX, startY: event.clientY, box, handle };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !loaded || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const deltaX = ((event.clientX - drag.startX) / rect.width) * loaded.width;
    const deltaY = ((event.clientY - drag.startY) / rect.height) * loaded.height;
    if (drag.handle === "move") {
      updateBox({ ...drag.box, x: drag.box.x + deltaX, y: drag.box.y + deltaY });
    } else {
      updateBox({ ...drag.box, width: drag.box.width + deltaX, height: drag.box.height + deltaY });
    }
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const dropHandlers = {
    onDragOver: (event: ReactDragEvent<HTMLDivElement>) => { event.preventDefault(); setDragging(true); },
    onDragLeave: () => setDragging(false),
    onDrop: (event: ReactDragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragging(false);
      void loadFile(event.dataTransfer.files[0]);
    },
  };

  return (
    <ToolShell
      slug="image-cropper"
      title={tw("image-cropper.title")}
      icon="Crop"
      sampleLabel={tw("image-cropper.trySample")}
      resetLabel={t("clear")}
      onSample={() => void handleSample()}
      onReset={handleReset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("image-cropper.privacyRibbon")}
      notice={errorMessage || undefined}
      noticeTone="danger"
      input={
        <ToolPane id="crop-stage-title" title={tw("image-cropper.stageTitle")} actions={
          <ToolBadge tone={loaded ? "success" : "neutral"}>
            {!loaded ? t("noImage") : busy ? t("encoding") : t("ready")}
          </ToolBadge>
        }>
          <div
            className="tp-image-stage"
            ref={stageRef}
            data-dragging={dragging ? "true" : undefined}
            {...dropHandlers}
          >
            {!loaded ? (
              <label className="tp-image-stage-drop" htmlFor="crop-stage-file">
                <Upload aria-hidden="true" />
                <strong>{t("dropImageHere")}</strong>
                <small>PNG, JPEG, WebP or SVG</small>
                <span className="tp-tool-drop-btn">{t("chooseImage")}</span>
                <input
                  id="crop-stage-file"
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_TYPES.join(",")}
                  className="sr-only"
                  onChange={(event) => void loadFile(event.target.files?.[0])}
                />
              </label>
            ) : (
              <div className="tp-image-crop-frame" onPointerMove={onPointerMove} onPointerUp={onPointerUp}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={loaded.url} alt={tw("image-cropper.previewAlt")} />
                {percent ? (
                  <div
                    className={`tp-image-crop-box${shape === "circle" ? " is-circle" : ""}`}
                    onPointerDown={(event) => startDrag(event, "move")}
                    style={{
                      left: `${percent.left}%`,
                      top: `${percent.top}%`,
                      width: `${percent.width}%`,
                      height: `${percent.height}%`,
                    }}
                  >
                    <span
                      className="tp-image-crop-grip"
                      role="presentation"
                      onPointerDown={(event) => startDrag(event, "se")}
                    />
                  </div>
                ) : null}
              </div>
            )}
          </div>

          <ImageMeta parts={loaded ? [
            { name: loaded.name },
            `${box.width} × ${box.height} px`,
            `Aspect ${preset}`,
            formatBytes(output?.size ?? loaded.size),
          ] : []} />
        </ToolPane>
      }
      result={
        <ToolPane id="crop-controls-title" title={tw("image-cropper.presets")}>
          <p className="tp-tool-label">{tw("image-cropper.presets")}</p>
          <div className="tp-image-pills">
            {([
              { value: "free" as const, label: tw("image-cropper.presetFree") },
              { value: "1:1" as const, label: "1:1" },
              { value: "4:3" as const, label: "4:3" },
              { value: "16:9" as const, label: "16:9" },
              { value: "3:4" as const, label: "4:5" },
            ]).map((item) => (
              <ImagePill
                key={item.value}
                label={item.label}
                large
                active={preset === item.value && shape !== "circle"}
                onClick={() => chooseAspect(item.value)}
              />
            ))}
            <ImagePill label="Circle" large active={shape === "circle"} onClick={chooseCircle} />
          </div>

          <p className="tp-tool-label" style={{ marginTop: 12 }}>{t("options")}</p>
          <div className="grid grid-cols-4 gap-2">
            <Button type="button" variant="secondary" size="icon" aria-label="Rotate 90 degrees" onClick={() => {
              const next = (rotation + 90) % 360;
              setRotation(next);
              void renderCrop(box, format, quality, shape, next, flipH, flipV);
            }}><RotateCw aria-hidden="true" /></Button>
            <Button type="button" variant="secondary" size="icon" aria-label="Flip horizontal" aria-pressed={flipH} onClick={() => {
              const next = !flipH;
              setFlipH(next);
              void renderCrop(box, format, quality, shape, rotation, next, flipV);
            }}><FlipHorizontal aria-hidden="true" /></Button>
            <Button type="button" variant="secondary" size="icon" aria-label="Flip vertical" aria-pressed={flipV} onClick={() => {
              const next = !flipV;
              setFlipV(next);
              void renderCrop(box, format, quality, shape, rotation, flipH, next);
            }}><FlipVertical aria-hidden="true" /></Button>
            <Button type="button" variant="secondary" size="icon" aria-label="Reset crop" onClick={() => {
              setRotation(0);
              setFlipH(false);
              setFlipV(false);
              const start = loaded ? initialCropBox({ width: loaded.width, height: loaded.height }, preset) : box;
              setBox(start);
              void renderCrop(start, format, quality, shape, 0, false, false);
            }}><RotateCcw aria-hidden="true" /></Button>
          </div>

          <details className="tp-tool-group tp-tool-group--flush">
            <summary className="tp-tool-group-title cursor-pointer">{tw("image-cropper.precisionExport")}</summary>
            <div className="tp-tool-group">
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: "crop-x", label: tw("image-cropper.cropX"), value: box.x, field: "x" as const },
                  { id: "crop-y", label: tw("image-cropper.cropY"), value: box.y, field: "y" as const },
                  { id: "crop-w", label: tw("image-cropper.cropWidth"), value: box.width, field: "width" as const },
                  { id: "crop-h", label: tw("image-cropper.cropHeight"), value: box.height, field: "height" as const },
                ].map((field) => (
                  <label key={field.id} className="flex flex-col gap-1" htmlFor={field.id}>
                    <span className="tp-tool-label">{field.label}</span>
                    <div className="relative">
                      <input
                        id={field.id}
                        type="number"
                        min={0}
                        value={Math.round(field.value)}
                        className={`${selectClassName} pr-12`}
                        onChange={(event) => updateBox({ ...box, [field.field]: Number(event.target.value) || 0 })}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">px</span>
                    </div>
                  </label>
                ))}
              </div>
              <div className="tp-tool-segment" role="tablist" aria-label={t("format")}>
                {(["image/webp", "image/jpeg", "image/png"] as ImageFormat[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={format === value}
                    onClick={() => {
                      setFormat(value);
                      void renderCrop(box, value, quality, shape);
                    }}
                  >
                    {value === "image/jpeg" ? "JPG" : value.split("/")[1]?.toUpperCase()}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="tp-tool-label">{t("quality")}</span>
                <ToolBadge tone={format === "image/png" ? "neutral" : "accent"}>
                  {format === "image/png" ? tw("image-cropper.qualityPngHint") : `${Math.round(quality * 100)}%`}
                </ToolBadge>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={quality}
                disabled={format === "image/png"}
                aria-label={t("quality")}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setQuality(next);
                  void renderCrop(box, format, next, shape);
                }}
                className="w-full accent-[var(--accent-fill)]"
              />
            </div>
          </details>

          {loaded ? (
            <Button type="button" variant="secondary" className="tp-full-button" onClick={handleReset}>
              <Upload aria-hidden="true" />
              {t("replaceImage")}
            </Button>
          ) : null}

          <Button
            type="button"
            variant={output ? "default" : "secondary"}
            className={`tp-full-button${output ? "" : " tp-image-muted"}`}
            disabled={!output}
            onClick={() => {
              if (!output) return;
              const link = document.createElement("a");
              link.href = output.url;
              link.download = downloadName;
              link.click();
            }}
          >
            <Download aria-hidden="true" />
            {tw("image-cropper.downloadCropped")}
          </Button>

          <p className="tp-tool-label" style={{ marginTop: 12 }}>{tw("image-cropper.downloadVariations")}</p>
          <div className="tp-image-pills">
            {(["image/png", "image/jpeg", "image/webp"] as ImageFormat[]).map((candidate) => (
              <ImagePill
                key={candidate}
                label={candidate === "image/jpeg" ? "JPG" : candidate.split("/")[1]?.toUpperCase() ?? ""}
                active={format === candidate}
                onClick={() => {
                  if (!variations[candidate]) return;
                  const url = URL.createObjectURL(variations[candidate]);
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = `${downloadName.replace(/\.[^.]+$/u, "")}.${extensionForFormat(candidate)}`;
                  link.click();
                  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                }}
              />
            ))}
          </div>
        </ToolPane>
      }
    />
  );
}
