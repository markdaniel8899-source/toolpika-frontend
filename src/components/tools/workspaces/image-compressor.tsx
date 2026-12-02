"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Download, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolBadge, ToolPane, ToolShell, selectClassName } from "../workspace-ui";
import { ImageMeta, ImagePill } from "../image-workspace-ui";

const MAX_BYTES = 20 * 1024 * 1024;
const TARGETS = [0, 20 * 1024, 50 * 1024, 100 * 1024, 200 * 1024, 512 * 1024];
const FORMATS = ["keep", "image/webp", "image/jpeg", "image/png"] as const;
type CompressFormat = (typeof FORMATS)[number];

interface OriginalFile {
  url: string;
  name: string;
  size: number;
  image: HTMLImageElement;
}

interface CompressedFile {
  url: string;
  size: number;
  blob: Blob;
  ext: string;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("decode_failed"));
    image.src = src;
  });
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function encodeType(format: CompressFormat, name: string) {
  if (format !== "keep") return format;
  const match = /\.(\w+)$/u.exec(name.toLowerCase());
  const raw = match ? `image/${match[1]}` : "image/png";
  if (raw === "image/jpg") return "image/jpeg";
  if (raw === "image/svg" || raw === "image/svg+xml") return "image/webp";
  return ["image/png", "image/jpeg", "image/webp"].includes(raw) ? raw : "image/png";
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

export default function ImageCompressor() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const [original, setOriginal] = useState<OriginalFile | null>(null);
  const [compressed, setCompressed] = useState<CompressedFile | null>(null);
  const [quality, setQuality] = useState(80);
  const [format, setFormat] = useState<CompressFormat>("keep");
  const [target, setTarget] = useState(0);
  const [maxWidth, setMaxWidth] = useState(1600);
  const [maxHeight, setMaxHeight] = useState(1600);
  const [strip, setStrip] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState<"imageTooLarge" | "imageFailed" | null>(null);
  const [split, setSplit] = useState(50);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragging = useRef(false);

  useEffect(() => {
    if (!original) return;
    return () => URL.revokeObjectURL(original.url);
  }, [original]);

  useEffect(() => {
    if (!original) return;
    let cancelled = false;
    let createdUrl: string | null = null;

    const run = async () => {
      setBusy(true);
      setErrorCode(null);
      try {
        const image = original.image;
        const type = encodeType(format, original.name);
        const scale = Math.min(1, maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
        const width = Math.max(1, Math.round(image.naturalWidth * scale));
        const height = Math.max(1, Math.round(image.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (!context) throw new Error("no_context");
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, width, height);
        context.drawImage(image, 0, 0, width, height);

        const lossy = type === "image/jpeg" || type === "image/webp";
        let blob: Blob | null = null;
        let chosenQuality = quality;

        if (target > 0 && lossy) {
          let low = 1;
          let high = 100;
          for (let index = 0; index < 8; index += 1) {
            const candidate = Math.round((low + high) / 2);
            const result = await toBlob(canvas, type, candidate / 100);
            if (cancelled) return;
            if (result && result.size <= target) {
              blob = result;
              chosenQuality = candidate;
              high = candidate - 1;
            } else {
              low = candidate + 1;
            }
          }
          if (!blob) blob = await toBlob(canvas, type, 0.01);
        } else if (target > 0) {
          let scaleDown = 0.9;
          for (let index = 0; index < 6; index += 1) {
            const smaller = document.createElement("canvas");
            smaller.width = Math.max(1, Math.round(width * scaleDown));
            smaller.height = Math.max(1, Math.round(height * scaleDown));
            smaller.getContext("2d")?.drawImage(canvas, 0, 0, smaller.width, smaller.height);
            const result = await toBlob(smaller, type);
            if (cancelled) return;
            if (result && result.size <= target) {
              blob = result;
              break;
            }
            scaleDown -= 0.12;
          }
          if (!blob) blob = await toBlob(canvas, type);
        } else {
          blob = await toBlob(canvas, type, lossy ? quality / 100 : undefined);
        }

        if (!blob || cancelled) return;
        createdUrl = URL.createObjectURL(blob);
        if (target > 0 && lossy) setQuality(chosenQuality);
        setCompressed({
          url: createdUrl,
          size: blob.size,
          blob,
          ext: type === "image/jpeg" ? "jpg" : type.split("/")[1] ?? "png",
        });
      } catch {
        if (!cancelled) setErrorCode("imageFailed");
      } finally {
        if (!cancelled) setBusy(false);
      }
    };

    void run();
    return () => {
      cancelled = true;
      setCompressed(null);
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [original, quality, format, target, maxWidth, maxHeight]);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setErrorCode("imageFailed");
      return;
    }
    if (file.size > MAX_BYTES) {
      setErrorCode("imageTooLarge");
      return;
    }
    try {
      const url = URL.createObjectURL(file);
      const image = await loadImage(url);
      setErrorCode(null);
      setCompressed(null);
      setOriginal({ url, image, name: file.name, size: file.size });
    } catch {
      setErrorCode("imageFailed");
    }
  };

  const handleSample = async () => {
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
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) await handleFile(new File([blob], "toolpika-sample.png", { type: "image/png" }));
  };

  const handleReset = () => {
    setOriginal(null);
    setCompressed(null);
    setQuality(80);
    setFormat("keep");
    setTarget(0);
    setMaxWidth(1600);
    setMaxHeight(1600);
    setStrip(true);
    setSplit(50);
    setErrorCode(null);
  };

  const moveSplit = (clientX: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    setSplit(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
  };

  const delta = original && compressed && original.size > 0
    ? Math.round((1 - compressed.size / original.size) * 100)
    : 0;
  const saved = Math.max(0, (original?.size ?? 0) - (compressed?.size ?? 0));
  const downloadName = `${(original?.name ?? "image").replace(/\.[^.]+$/u, "")}-compressed.${compressed?.ext ?? "jpg"}`;

  return (
    <ToolShell
      slug="image-compressor"
      title={tw("image-compressor.title")}
      icon="Image"
      sampleLabel={tw("image-compressor.trySample") ?? t("chooseImage")}
      resetLabel={t("clear")}
      onSample={() => void handleSample()}
      onReset={handleReset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("image-compressor.privacyRibbon") ?? t("imageNote")}
      input={
        <ToolPane id="compress-stage-title" title={t("beforeAfter")}>
          <input
            ref={fileInputRef}
            id="image-compressor-file"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/svg+xml"
            className="sr-only"
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
          <div
            className="tp-image-stage"
            ref={stageRef}
            style={{ ["--split" as string]: `${split}%` }}
            onPointerMove={(event) => {
              if (dragging.current) moveSplit(event.clientX);
            }}
            onPointerUp={() => { dragging.current = false; }}
            onPointerLeave={() => { dragging.current = false; }}
          >
            {!original ? (
              <label
                className="tp-image-stage-drop"
                htmlFor="image-compressor-file"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  void handleFile(event.dataTransfer.files[0]);
                }}
              >
                <span className="tp-image-stage-badge">{t("batchMode")}</span>
                <Download aria-hidden="true" />
                <strong>{t("dropImageHere")}</strong>
                <small>PNG, JPEG, WebP or SVG</small>
                <span className="tp-tool-drop-btn">{t("chooseImage")}</span>
              </label>
            ) : (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="tp-image-base" src={original.url} alt={t("original")} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="tp-image-over" src={compressed?.url ?? original.url} alt={t("compressed")} />
                <span className="tp-image-stage-tag tp-image-stage-tag--left">{t("original")}</span>
                <span className="tp-image-stage-tag tp-image-stage-tag--right">{t("compressed")}</span>
                <span className="tp-image-divider" aria-hidden="true" />
                <button
                  type="button"
                  className="tp-image-grip"
                  aria-label={t("preview")}
                  onPointerDown={() => { dragging.current = true; }}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowLeft") setSplit((value) => Math.max(0, value - 2));
                    if (event.key === "ArrowRight") setSplit((value) => Math.min(100, value + 2));
                  }}
                >
                  ||
                </button>
              </>
            )}
          </div>

          <ImageMeta parts={original ? [
            { name: original.name },
            `${original.image.naturalWidth} × ${original.image.naturalHeight}`,
            formatBytes(original.size),
            "→",
            formatBytes(compressed?.size ?? original.size),
            delta >= 0 ? `-${delta}%` : `+${Math.abs(delta)}%`,
          ] : []} />

          {!original ? (
            <p className="tp-tool-hint">{t("imageNote")}</p>
          ) : (
            <div className="tp-image-compression">
              <div className="tp-image-compression-head">
                <span className="tp-tool-label">{t("compressionResult")}</span>
                <ToolBadge tone={delta >= 0 ? "neutral" : "warning"}>
                  {delta >= 0 ? `-${delta}%` : `+${Math.abs(delta)}%`}
                </ToolBadge>
              </div>
              <div className="tp-image-cr-row"><span>{t("originalSize")}</span><b>{formatBytes(original.size)}</b></div>
              <div className="tp-image-cr-row"><span>{t("compressedSize")}</span><b>{formatBytes(compressed?.size ?? original.size)}</b></div>
              <div className="tp-image-cr-row"><span>{t("spaceSaved")}</span><b>{formatBytes(saved)}</b></div>
              <div className="tp-image-cr-bar"><i style={{ width: `${Math.max(0, delta)}%` }} /></div>
              {target > 0 ? (
                <p className="tp-tool-hint">{`${t("targetSize")} ${formatBytes(target)} · ${formatBytes(compressed?.size ?? original.size)}`}</p>
              ) : null}
            </div>
          )}

          {errorCode ? <p className="tp-tool-error" role="alert">{t(errorCode)}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane id="compress-controls-title" title={t("quality")} actions={
          <>
            {busy ? <ToolBadge tone="accent">{t("encoding")}</ToolBadge> : null}
            <ToolBadge tone="accent">{quality}%</ToolBadge>
          </>
        }>
          <input
            type="range"
            min={1}
            max={100}
            value={quality}
            aria-label={t("quality")}
            onChange={(event) => {
              setTarget(0);
              setQuality(Number(event.target.value));
            }}
            className="w-full accent-[var(--accent-fill)]"
          />
          <div className="tp-image-pills">
            {[
              { value: 90, label: `${t("high")} 90` },
              { value: 80, label: `${t("balanced")} 80` },
              { value: 65, label: `${t("web")} 65` },
            ].map((preset) => (
              <ImagePill
                key={preset.value}
                label={preset.label}
                active={quality === preset.value}
                onClick={() => { setTarget(0); setQuality(preset.value); }}
              />
            ))}
          </div>

          <p className="tp-tool-label" style={{ marginTop: 14 }}>{t("targetSize")}</p>
          <div className="tp-image-pills">
            {TARGETS.map((value) => (
              <ImagePill
                key={value}
                label={value === 0 ? t("off") : `${value / 1024} KB`}
                active={target === value}
                onClick={() => setTarget(value)}
              />
            ))}
          </div>

          <p className="tp-tool-label" style={{ marginTop: 16 }}>{t("format")}</p>
          <div className="tp-tool-group tp-tool-group--flush">
            <div className="tp-tool-segment" role="tablist" aria-label={t("format")}>
              {FORMATS.map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={format === value}
                  onClick={() => setFormat(value)}
                >
                  {value === "keep" ? t("keepOriginal") : value.split("/")[1]?.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <details className="tp-tool-group tp-tool-group--flush">
            <summary className="tp-tool-group-title cursor-pointer">{t("advancedOptions")}</summary>
            <div className="tp-tool-group">
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1" htmlFor="compress-max-width">
                  <span className="tp-tool-label">{t("maxWidth")}</span>
                  <div className="relative">
                    <input id="compress-max-width" type="number" min={1} value={maxWidth} className={`${selectClassName} pr-12`} onChange={(event) => setMaxWidth(Math.max(1, Number(event.target.value) || 1))} />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">px</span>
                  </div>
                </label>
                <label className="flex flex-col gap-1" htmlFor="compress-max-height">
                  <span className="tp-tool-label">{t("maxHeight")}</span>
                  <div className="relative">
                    <input id="compress-max-height" type="number" min={1} value={maxHeight} className={`${selectClassName} pr-12`} onChange={(event) => setMaxHeight(Math.max(1, Number(event.target.value) || 1))} />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">px</span>
                  </div>
                </label>
              </div>
              <label className="tp-check-row" htmlFor="compress-strip">
                <input id="compress-strip" type="checkbox" className="tp-checkbox" checked={strip} onChange={(event) => setStrip(event.target.checked)} />
                <span className="tp-check-label">{t("stripMetadata")}</span>
              </label>
            </div>
          </details>

          {original ? (
            <Button type="button" variant="secondary" className="tp-full-button" onClick={() => fileInputRef.current?.click()}>
              <RotateCcw aria-hidden="true" />
              {t("replaceImage")}
            </Button>
          ) : null}

          <Button
            type="button"
            variant={compressed ? "default" : "secondary"}
            className={`tp-full-button${compressed ? "" : " tp-image-muted"}`}
            disabled={!compressed}
            onClick={() => {
              if (!compressed) return;
              const link = document.createElement("a");
              link.href = compressed.url;
              link.download = downloadName;
              link.click();
            }}
          >
            <Download aria-hidden="true" />
            {t("download")}
          </Button>
        </ToolPane>
      }
    />
  );
}
