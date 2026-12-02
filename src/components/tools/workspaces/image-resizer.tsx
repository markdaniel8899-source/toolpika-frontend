"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Download, LoaderCircle, Lock, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolBadge, ToolPane, ToolShell, selectClassName, usePersistedOptions } from "../workspace-ui";
import { ImageMeta, ImagePill } from "../image-workspace-ui";
import {
  ACCEPTED_TYPES,
  MAX_CANVAS_SIDE,
  MAX_FILE_BYTES,
  extensionForFormat,
  fitWithin,
  formatBytes,
  parseFileName,
  type AspectLock,
  type ImageFormat,
} from "./image-resizer.logic";

type ResizeOptions = {
  width: string;
  height: string;
  lock: AspectLock;
  format: ImageFormat;
  quality: number;
};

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

type ResizeErrorCode = "unsupported" | "tooLarge" | "decodeFailed" | "canvasLimit" | "resizeFailed";

const DEFAULT_OPTIONS: ResizeOptions = {
  width: "",
  height: "",
  lock: "auto",
  format: "image/jpeg",
  quality: 0.85,
};
const FORMATS: ImageFormat[] = ["image/webp", "image/png", "image/jpeg"];
const PRESETS = [
  { width: "1080", height: "1080", label: "1080 × 1080" },
  { width: "1200", height: "630", label: "1200 × 630" },
  { width: "1920", height: "1080", label: "1920 × 1080" },
];

async function decodeSource(file: File, url: string): Promise<DecodedImage> {
  if (typeof globalThis.createImageBitmap === "function") {
    try {
      const bitmap = await globalThis.createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // Fall through to the Image element below.
    }
  }
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new globalThis.Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("decode_failed"));
    element.src = url;
  });
  return {
    source: image,
    width: image.naturalWidth,
    height: image.naturalHeight,
    close: () => undefined,
  };
}

function cssToken(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function parseDimension(value: string): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export default function ImageResizer() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const { options, update, reset: resetOptions } = usePersistedOptions(
    "toolpika:image-resizer:options",
    DEFAULT_OPTIONS,
  );
  const [loaded, setLoaded] = useState<LoadedImage | null>(null);
  const [output, setOutput] = useState<OutputImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [errorCode, setErrorCode] = useState<ResizeErrorCode | null>(null);
  const [mode, setMode] = useState<"px" | "pct">("px");
  const [percent, setPercent] = useState(50);
  const [keepFormat, setKeepFormat] = useState(true);

  const sourceRef = useRef<DecodedImage | null>(null);
  const renderIdRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const sourceFormat: ImageFormat = loaded?.name.toLowerCase().endsWith(".png")
    ? "image/png"
    : loaded?.name.toLowerCase().endsWith(".webp")
      ? "image/webp"
      : "image/jpeg";
  const effectiveOptions = useMemo(
    () => ({ ...options, format: keepFormat ? sourceFormat : options.format }),
    [options, keepFormat, sourceFormat],
  );

  const releaseSource = useCallback(() => {
    if (sourceRef.current) {
      sourceRef.current.close();
      sourceRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!loaded) return;
    return () => URL.revokeObjectURL(loaded.url);
  }, [loaded]);

  useEffect(() => () => releaseSource(), [releaseSource]);

  useEffect(() => {
    const source = sourceRef.current;
    if (!loaded || !source) return;

    const requestId = ++renderIdRef.current;
    let outputUrl: string | null = null;
    setOutput(null);
    setErrorCode(null);
    setBusy(true);

    const target = fitWithin(
      loaded.width,
      loaded.height,
      parseDimension(effectiveOptions.width),
      parseDimension(effectiveOptions.height),
      effectiveOptions.lock,
    );
    const stale = () => requestId !== renderIdRef.current;
    const fail = (code: ResizeErrorCode) => {
      if (stale()) return;
      setErrorCode(code);
      setBusy(false);
    };

    if (target.width > MAX_CANVAS_SIDE || target.height > MAX_CANVAS_SIDE) {
      fail("canvasLimit");
      return () => { renderIdRef.current += 1; };
    }

    const run = async () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = target.width;
        canvas.height = target.height;
        const context = canvas.getContext("2d");
        if (!context) {
          fail("resizeFailed");
          return;
        }
        if (effectiveOptions.format === "image/jpeg") {
          const surface = cssToken("--surface") || cssToken("--background");
          if (surface) {
            context.fillStyle = surface;
            context.fillRect(0, 0, target.width, target.height);
          }
        }
        context.drawImage(source.source, 0, 0, target.width, target.height);
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, effectiveOptions.format, effectiveOptions.quality);
        });
        if (!blob) {
          fail("resizeFailed");
          return;
        }
        if (stale()) return;
        outputUrl = URL.createObjectURL(blob);
        setOutput({ url: outputUrl, blob, size: blob.size, width: target.width, height: target.height });
        setBusy(false);
      } catch {
        fail("resizeFailed");
      }
    };

    void run();
    return () => {
      renderIdRef.current += 1;
      if (outputUrl) URL.revokeObjectURL(outputUrl);
    };
  }, [loaded, effectiveOptions]);

  const loadFile = useCallback(
    async (candidate: File | undefined) => {
      if (!candidate) return;
      if (!(ACCEPTED_TYPES as readonly string[]).includes(candidate.type)) {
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
        setLoaded({
          url,
          name: candidate.name,
          size: candidate.size,
          width: decoded.width,
          height: decoded.height,
        });
        update({ width: String(decoded.width), height: String(decoded.height), lock: "auto" });
        setMode("px");
      } catch {
        URL.revokeObjectURL(url);
        setErrorCode("decodeFailed");
        setBusy(false);
      }
    },
    [releaseSource, update],
  );

  const handleSample = async () => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 640;
      canvas.height = 360;
      const context = canvas.getContext("2d");
      if (!context) {
        setErrorCode("resizeFailed");
        return;
      }
      const accent = cssToken("--accent");
      const raised = cssToken("--surface-raised") || cssToken("--surface");
      const textColor = cssToken("--text");
      if (accent && raised) {
        const gradient = context.createLinearGradient(0, 0, 640, 360);
        gradient.addColorStop(0, accent);
        gradient.addColorStop(1, raised);
        context.fillStyle = gradient;
        context.fillRect(0, 0, 640, 360);
      }
      if (textColor) {
        context.fillStyle = textColor;
        context.font = "600 32px sans-serif";
        context.fillText("Toolpika sample image", 48, 190);
      }
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (blob) await loadFile(new File([blob], "toolpika-sample.png", { type: "image/png" }));
    } catch {
      setErrorCode("resizeFailed");
    }
  };

  const handleReset = () => {
    setLoaded(null);
    setOutput(null);
    setErrorCode(null);
    setDragging(false);
    setMode("px");
    setPercent(50);
    setKeepFormat(true);
    releaseSource();
    resetOptions();
  };

  const errorMessage = errorCode
    ? errorCode === "unsupported"
      ? tw("image-resizer.errorUnsupported")
      : errorCode === "tooLarge"
        ? tw("image-resizer.errorTooLarge")
        : errorCode === "decodeFailed"
          ? tw("image-resizer.errorDecode")
          : errorCode === "canvasLimit"
            ? tw("image-resizer.errorCanvasLimit")
            : tw("image-resizer.errorResize")
    : "";

  const changeWidth = (value: string) => {
    const width = Math.max(1, Number(value) || 1);
    if (mode === "pct") {
      setPercent(width);
      if (loaded) {
        update({
          width: String(Math.round((loaded.width * width) / 100)),
          height: String(Math.round((loaded.height * width) / 100)),
        });
      }
      return;
    }
    const next: Partial<ResizeOptions> = { width: String(width) };
    if (loaded && options.lock === "auto") {
      next.height = String(Math.round((width * loaded.height) / loaded.width));
    }
    update(next);
  };

  const changeHeight = (value: string) => {
    const height = Math.max(1, Number(value) || 1);
    if (mode === "pct") {
      changeWidth(value);
      return;
    }
    update({ height: String(height) });
  };

  const applyPreset = (width: string, height: string) => {
    setMode("px");
    update({ width, height });
  };

  const downloadName = loaded
    ? `${parseFileName(loaded.name).base || tw("image-resizer.defaultFileName")}-resized.${extensionForFormat(effectiveOptions.format)}`
    : `${tw("image-resizer.defaultFileName")}-resized.${extensionForFormat(effectiveOptions.format)}`;

  return (
    <ToolShell
      slug="image-resizer"
      title={tw("image-resizer.title")}
      icon="Maximize2"
      sampleLabel={tw("image-resizer.trySample")}
      resetLabel={tw("image-resizer.reset")}
      onSample={() => void handleSample()}
      onReset={handleReset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("image-resizer.privacyLabel")}
      input={
        <ToolPane id="resize-stage-title" title={t("preview")} actions={
          <ToolBadge tone={loaded ? "success" : "neutral"}>
            {!loaded ? t("noImage") : busy ? t("encoding") : t("ready")}
          </ToolBadge>
        }>
          <div
            className="tp-image-stage"
            data-dragging={dragging ? "true" : undefined}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              void loadFile(event.dataTransfer.files[0]);
            }}
          >
            {!loaded ? (
              <label className="tp-image-stage-drop" htmlFor="resize-stage-file">
                <span className="tp-image-stage-badge">{t("batchMode")}</span>
                <Upload aria-hidden="true" />
                <strong>{t("dropImageHere")}</strong>
                <small>PNG, JPEG, WebP or SVG</small>
                <span className="tp-tool-drop-btn">{t("chooseImage")}</span>
                <input
                  id="resize-stage-file"
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_TYPES.join(",")}
                  className="sr-only"
                  onChange={(event) => void loadFile(event.target.files?.[0])}
                />
              </label>
            ) : busy ? (
              <div className="tp-image-empty"><LoaderCircle aria-hidden="true" />{tw("image-resizer.processing")}</div>
            ) : (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={output?.url ?? loaded.url} alt={tw("image-resizer.previewAlt")} />
            )}
          </div>

          <ImageMeta parts={loaded ? [
            { name: loaded.name },
            `${loaded.width} × ${loaded.height}`,
            "→",
            output ? `${output.width} × ${output.height}` : "—",
            formatBytes(output?.size ?? loaded.size),
          ] : []} />

          {errorMessage ? <p className="tp-tool-error" role="alert">{errorMessage}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane id="resize-controls-title" title={tw("image-resizer.controlsTitle") ?? tw("image-resizer.inputTitle")}>
          <div className="tp-tool-group tp-tool-group--flush">
            <div className="tp-tool-segment" role="tablist" aria-label={tw("image-resizer.inputTitle")}>
              {[
                { value: "px" as const, label: tw("image-resizer.customDimensions") },
                { value: "pct" as const, label: "By percentage" },
              ].map((tab) => (
                <button key={tab.value} type="button" role="tab" aria-selected={mode === tab.value} onClick={() => setMode(tab.value)}>
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1" htmlFor="resize-width">
              <span className="tp-tool-label">{tw("image-resizer.width")}</span>
              <div className="relative">
                <input
                  id="resize-width"
                  type="number"
                  min={1}
                  value={mode === "pct" ? percent : options.width}
                  className={`${selectClassName} pr-12`}
                  onChange={(event) => changeWidth(event.target.value)}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">
                  {mode === "pct" ? "%" : "px"}
                </span>
              </div>
            </label>
            <label className="flex flex-col gap-1" htmlFor="resize-height">
              <span className="tp-tool-label">{tw("image-resizer.height")}</span>
              <div className="relative">
                <input
                  id="resize-height"
                  type="number"
                  min={1}
                  value={mode === "pct" ? percent : options.height}
                  className={`${selectClassName} pr-12`}
                  disabled={mode === "pct" || options.lock === "auto"}
                  onChange={(event) => changeHeight(event.target.value)}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[var(--muted)]">
                  {mode === "pct" ? "%" : "px"}
                </span>
              </div>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label={tw("image-resizer.aspectLock")}
              aria-pressed={options.lock === "auto"}
              onClick={() => update({ lock: options.lock === "auto" ? "free" : "auto" })}
            >
              <Lock aria-hidden="true" />
            </Button>
            <span className="tp-tool-hint">{options.lock === "auto" ? tw("image-resizer.lockWidth") : tw("image-resizer.lockUnlocked")}</span>
          </div>

          <p className="tp-tool-label" style={{ marginTop: 16 }}>{tw("image-resizer.presets")}</p>
          <div className="tp-image-pills">
            {PRESETS.map((preset) => (
              <ImagePill
                key={preset.label}
                label={preset.label}
                active={options.width === preset.width && options.height === preset.height}
                onClick={() => applyPreset(preset.width, preset.height)}
              />
            ))}
            <ImagePill
              label="50%"
              active={mode === "pct" && percent === 50}
              onClick={() => {
                setMode("pct");
                setPercent(50);
                if (loaded) update({ width: String(Math.round(loaded.width / 2)), height: String(Math.round(loaded.height / 2)) });
              }}
            />
          </div>

          <p className="tp-tool-label" style={{ marginTop: 16 }}>{t("format")}</p>
          <div className="tp-tool-group tp-tool-group--flush">
            <div className="tp-tool-segment" role="tablist" aria-label={t("format")}>
              <button type="button" role="tab" aria-selected={keepFormat} onClick={() => setKeepFormat(true)}>
                {t("keepOriginal")}
              </button>
              {FORMATS.map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={!keepFormat && options.format === value}
                  onClick={() => { setKeepFormat(false); update({ format: value }); }}
                >
                  {value === "image/jpeg" ? "JPG" : value.split("/")[1]?.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3" style={{ marginTop: 12 }}>
            <span className="tp-tool-label">{t("quality")}</span>
            <ToolBadge tone={options.format === "image/png" ? "neutral" : "accent"}>
              {options.format === "image/png" ? tw("image-resizer.qualityPngHint") : `${Math.round(options.quality * 100)}%`}
            </ToolBadge>
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.01}
            value={options.quality}
            disabled={options.format === "image/png"}
            aria-label={t("quality")}
            onChange={(event) => update({ quality: Number(event.target.value) })}
            className="w-full accent-[var(--accent-fill)]"
          />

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
            {t("download")}
          </Button>
        </ToolPane>
      }
    />
  );
}
