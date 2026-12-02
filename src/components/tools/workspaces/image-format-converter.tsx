"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { useTranslations } from "next-intl";
import { Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolBadge, ToolPane, ToolShell, selectClassName } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  clampQuality,
  formatBytes,
  formatDelta,
  isAcceptedType,
  isLossy,
  MAX_FILE_BYTES,
  outputFileName,
  sizeDelta,
  type OutputFormat,
} from "./image-format-converter.logic";

interface OriginalImage {
  file: File;
  url: string;
  width: number;
  height: number;
}

interface ConvertedImage {
  url: string;
  blob: Blob;
  width: number;
  height: number;
}

type ErrorCode = "type" | "size" | "decode" | "failed" | "unsupported";

const FILLS = [
  { color: "#ffffff", label: "White" },
  { color: "#111827", label: "Dark" },
  { color: "#5b4bff", label: "Accent" },
  { color: "#0f7a5a", label: "Green" },
];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("decode_failed"));
    image.src = url;
  });
}

function detectAvif(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    return canvas.toDataURL("image/avif").startsWith("data:image/avif");
  } catch {
    return false;
  }
}

export default function ImageFormatConverter() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");

  const [original, setOriginal] = useState<OriginalImage | null>(null);
  const [converted, setConverted] = useState<ConvertedImage | null>(null);
  const [format, setFormat] = useState<OutputFormat>("image/webp");
  const [quality, setQuality] = useState(82);
  const [background, setBackground] = useState("#ffffff");
  const [errorCode, setErrorCode] = useState<ErrorCode | null>(null);
  const [busy, setBusy] = useState(false);
  const [avifSupported] = useState(detectAvif);
  const [dragging, setDragging] = useState(false);

  const originalUrlRef = useRef<string | null>(null);
  const convertedUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current);
    if (convertedUrlRef.current) URL.revokeObjectURL(convertedUrlRef.current);
  }, []);

  const convert = useCallback(async (
    source: OriginalImage,
    targetFormat: OutputFormat,
    targetQuality: number,
    fill: string,
  ) => {
    setBusy(true);
    setErrorCode(null);
    try {
      const image = await loadImage(source.url);
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("no_context");
      if (targetFormat === "image/jpeg") {
        context.globalCompositeOperation = "destination-over";
        context.fillStyle = fill || "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.globalCompositeOperation = "source-over";
      }
      context.drawImage(image, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(
          resolve,
          targetFormat,
          isLossy(targetFormat) ? clampQuality(targetQuality) / 100 : undefined,
        );
      });
      if (!blob || blob.type !== targetFormat) throw new Error("encode_failed");
      if (convertedUrlRef.current) URL.revokeObjectURL(convertedUrlRef.current);
      const url = URL.createObjectURL(blob);
      convertedUrlRef.current = url;
      setConverted({ url, blob, width: canvas.width, height: canvas.height });
    } catch {
      setErrorCode(targetFormat === "image/avif" && !avifSupported ? "unsupported" : "failed");
      setConverted(null);
    } finally {
      setBusy(false);
    }
  }, [avifSupported]);

  const handleFile = useCallback((file: File) => {
    if (!isAcceptedType(file.type)) {
      setErrorCode("type");
      setConverted(null);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setErrorCode("size");
      setConverted(null);
      return;
    }
    if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current);
    const url = URL.createObjectURL(file);
    originalUrlRef.current = url;
    loadImage(url).then((image) => {
      const source: OriginalImage = { file, url, width: image.naturalWidth, height: image.naturalHeight };
      setOriginal(source);
      void convert(source, format, quality, background);
    }).catch(() => {
      setErrorCode("decode");
      setConverted(null);
    });
  }, [convert, format, quality, background]);

  const handleInput = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) handleFile(file);
    event.target.value = "";
  };

  const dropHandlers = {
    onDragOver: (event: DragEvent<HTMLElement>) => { event.preventDefault(); setDragging(true); },
    onDragLeave: () => setDragging(false),
    onDrop: (event: DragEvent<HTMLElement>) => {
      event.preventDefault();
      setDragging(false);
      const file = event.dataTransfer.files?.[0];
      if (file) handleFile(file);
    },
  };

  const handleSample = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 360;
    const context = canvas.getContext("2d");
    if (!context) return;
    const gradient = context.createLinearGradient(0, 0, 640, 360);
    gradient.addColorStop(0, "#5b4bff");
    gradient.addColorStop(1, "#8a7cff");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 640, 360);
    context.fillStyle = "#ffffff";
    context.font = "600 32px sans-serif";
    context.fillText("Toolpika sample image", 48, 190);
    canvas.toBlob((blob) => {
      if (blob) handleFile(new File([blob], "toolpika-sample.png", { type: "image/png" }));
    }, "image/png");
  };

  const handleReset = () => {
    if (originalUrlRef.current) URL.revokeObjectURL(originalUrlRef.current);
    if (convertedUrlRef.current) URL.revokeObjectURL(convertedUrlRef.current);
    originalUrlRef.current = null;
    convertedUrlRef.current = null;
    setOriginal(null);
    setConverted(null);
    setFormat("image/webp");
    setQuality(82);
    setBackground("#ffffff");
    setErrorCode(null);
    setDragging(false);
  };

  const changeFormat = (next: OutputFormat) => {
    if (next === "image/avif" && !avifSupported) {
      setErrorCode("unsupported");
      return;
    }
    setFormat(next);
    if (original) void convert(original, next, quality, background);
  };

  const changeQuality = (next: number) => {
    const value = clampQuality(next);
    setQuality(value);
    if (original && isLossy(format)) void convert(original, format, value, background);
  };

  const changeBackground = (next: string) => {
    setBackground(next);
    if (original && format === "image/jpeg") void convert(original, format, quality, next);
  };

  const errorText = errorCode === "type"
    ? `${tw("image-format-converter.errorType")} ${tw("image-format-converter.fixType")}`
    : errorCode === "size"
      ? `${tw("image-format-converter.errorSize")} ${tw("image-format-converter.fixSize")}`
      : errorCode === "decode"
        ? `${tw("image-format-converter.errorDecode")} ${tw("image-format-converter.fixDecode")}`
        : errorCode === "unsupported"
          ? `${tw("image-format-converter.errorAvif")} ${tw("image-format-converter.fixAvif")}`
          : errorCode === "failed"
            ? `${tw("image-format-converter.errorFailed")} ${tw("image-format-converter.fixFailed")}`
            : "";

  const delta = original && converted ? sizeDelta(original.file.size, converted.blob.size) : null;
  const fileName = original ? outputFileName(original.file.name, format) : "";
  const formatTabs: OutputFormat[] = ["image/webp", "image/png", "image/jpeg", "image/avif"];

  return (
    <ToolShell
      slug="image-format-converter"
      title={tw("image-format-converter.title")}
      icon="Image"
      sampleLabel={tw("image-format-converter.trySample")}
      resetLabel={t("clear")}
      onSample={handleSample}
      onReset={handleReset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("image-format-converter.privacyRibbon")}
      notice={errorText || undefined}
      noticeTone="danger"
      input={
        <ToolPane id="format-stage-title" title={t("preview")} actions={
          <ToolBadge tone={original ? "success" : "neutral"}>
            {!original ? t("noImage") : busy ? t("encoding") : t("ready")}
          </ToolBadge>
        }>
          <div
            className="tp-image-stage"
            data-dragging={dragging ? "true" : undefined}
            {...dropHandlers}
          >
            {!original ? (
              <label className="tp-image-stage-drop" htmlFor="format-stage-file">
                <span className="tp-image-stage-badge">{t("batchMode")}</span>
                <Upload aria-hidden="true" />
                <strong>{t("dropImageHere")}</strong>
                <small>PNG, JPEG, WebP or SVG</small>
                <span className="tp-tool-drop-btn">{t("chooseImage")}</span>
                <input
                  id="format-stage-file"
                  ref={fileInputRef}
                  type="file"
                  accept={["image/jpeg", "image/png", "image/webp", "image/avif", "image/bmp"].join(",")}
                  className="sr-only"
                  onChange={handleInput}
                />
              </label>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={converted?.url ?? original.url} alt={tw("image-format-converter.convertedPreview")} />
            )}
          </div>

          <ImageMeta parts={original ? [
            { name: original.file.name },
            `${original.width} × ${original.height}`,
            formatBytes(original.file.size),
            "→",
            format.split("/")[1]?.toUpperCase() ?? "",
            formatBytes(converted?.blob.size ?? original.file.size),
            delta ? formatDelta(delta) : "",
          ].filter(Boolean) : []} />

          {format === "image/avif" && !avifSupported ? (
            <p className="tp-tool-hint">{tw("image-format-converter.avifCapability")}</p>
          ) : null}
        </ToolPane>
      }
      result={
        <ToolPane id="format-controls-title" title={tw("image-format-converter.formatLabel")} actions={
          <Button type="button" variant="ghost" size="sm" onClick={() => fileInputRef.current?.click()}>
            {t("replaceImage")}
          </Button>
        }>
          <div className="tp-tool-group tp-tool-group--flush">
            <div className="tp-tool-segment" role="tablist" aria-label={tw("image-format-converter.formatLabel")}>
              {formatTabs.map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={format === value}
                  onClick={() => changeFormat(value)}
                >
                  {value.split("/")[1]?.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="tp-tool-label">{tw("image-format-converter.qualityLabel")}</span>
            <ToolBadge tone={format === "image/png" ? "neutral" : "accent"}>
              {format === "image/png" ? tw("image-format-converter.losslessNote") : `${quality}%`}
            </ToolBadge>
          </div>
          <input
            id="format-quality"
            type="range"
            min={1}
            max={100}
            value={quality}
            disabled={!isLossy(format)}
            aria-label={tw("image-format-converter.qualityLabel")}
            onChange={(event) => changeQuality(Number(event.target.value))}
            className="w-full accent-[var(--accent-fill)]"
          />
          <p className="tp-tool-hint">
            {isLossy(format) ? tw("image-format-converter.qualityHint") : tw("image-format-converter.losslessNote")}
          </p>

          <p className="tp-tool-label" style={{ marginTop: 16 }}>
            {tw("image-format-converter.backgroundLabel")}
            <span className="font-normal text-[var(--muted)]"> ({format === "image/jpeg" ? "JPEG" : "—"})</span>
          </p>
          <div className="tp-image-swatches">
            {FILLS.map((fill) => (
              <button
                key={fill.color}
                type="button"
                className="tp-image-swatch"
                style={{ background: fill.color }}
                aria-label={fill.label}
                aria-pressed={background.toLowerCase() === fill.color}
                onClick={() => changeBackground(fill.color)}
              />
            ))}
            <label className="tp-image-swatch-picker" title={tw("image-format-converter.backgroundHexLabel")}>
              <input
                id="format-native"
                type="color"
                value={background}
                aria-label={tw("image-format-converter.backgroundHexLabel")}
                onChange={(event) => changeBackground(event.target.value)}
              />
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="m2 22 1-1h3l9-9" /><path d="M3 21v-3l9-9" /><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.4-3.4" />
              </svg>
            </label>
          </div>
          <label className="flex flex-col gap-1" htmlFor="format-hex">
            <span className="tp-tool-label">{tw("image-format-converter.backgroundHexLabel")}</span>
            <input
              id="format-hex"
              className={selectClassName}
              value={background}
              spellCheck={false}
              onChange={(event) => {
                const value = event.target.value.trim();
                if (/^#[\da-f]{6}$/iu.test(value)) changeBackground(value);
              }}
            />
          </label>
          <p className="tp-tool-hint">{tw("image-format-converter.backgroundHint")}</p>

          {original ? (
            <Button type="button" variant="secondary" className="tp-full-button" onClick={handleReset}>
              <Upload aria-hidden="true" />
              {t("replaceImage")}
            </Button>
          ) : null}

          <Button
            type="button"
            variant={converted ? "default" : "secondary"}
            className={`tp-full-button${converted ? "" : " tp-image-muted"}`}
            disabled={!converted}
            onClick={() => {
              if (!converted) return;
              const link = document.createElement("a");
              link.href = converted.url;
              link.download = fileName;
              link.click();
            }}
          >
            <Download aria-hidden="true" />
            {`${t("download")} ${format.split("/")[1]?.toUpperCase() ?? ""}`}
          </Button>
        </ToolPane>
      }
    />
  );
}
