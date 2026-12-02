"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent as ReactDragEvent } from "react";
import { useTranslations } from "next-intl";
import { Download, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolBadge, ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  ACCEPTED_TYPES,
  MAX_FILE_BYTES,
  extensionForFormat,
  formatBytes,
  isAcceptedType,
  parseFileName,
  scanForExif,
  type ExifScan,
  type FileFacts,
  type ImageFormat,
} from "./exif-metadata-remover.logic";

interface OriginalImage {
  facts: FileFacts;
  url: string;
  width: number;
  height: number;
}

interface CleanImage {
  url: string;
  blob: Blob;
  size: number;
  width: number;
  height: number;
}

type ExifErrorCode = "unsupported" | "tooLarge" | "decodeFailed" | "renderFailed";
type OutputChoice = "original" | ImageFormat;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new globalThis.Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("decode_failed"));
    image.src = src;
  });
}

function surfaceColor(): string {
  const root = getComputedStyle(document.documentElement);
  return root.getPropertyValue("--surface").trim() || root.getPropertyValue("--background").trim() || "#ffffff";
}

/** Keep Original re-encodes in the source format; every other choice is explicit. */
function resolvedFormat(choice: OutputChoice, sourceType: string): ImageFormat {
  if (choice !== "original") return choice;
  return isAcceptedType(sourceType) ? (sourceType as ImageFormat) : "image/png";
}

export default function ExifMetadataRemover() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");

  const [original, setOriginal] = useState<OriginalImage | null>(null);
  const [scan, setScan] = useState<ExifScan | null>(null);
  const [format, setFormat] = useState<OutputChoice>("original");
  const [quality, setQuality] = useState(0.9);
  const [clean, setClean] = useState<CleanImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [errorCode, setErrorCode] = useState<ExifErrorCode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cleanUrlRef = useRef<string | null>(null);
  const renderIdRef = useRef(0);
  const bytesRef = useRef<Uint8Array | null>(null);

  useEffect(() => () => {
    if (cleanUrlRef.current) URL.revokeObjectURL(cleanUrlRef.current);
  }, []);

  useEffect(() => {
    if (!original) return;
    return () => URL.revokeObjectURL(original.url);
  }, [original]);

  const renderClean = useCallback(
    async (image: OriginalImage, nextFormat: ImageFormat, nextQuality: number) => {
      const requestId = ++renderIdRef.current;
      setBusy(true);
      setErrorCode(null);
      try {
        const decoded = await loadImage(image.url);
        if (requestId !== renderIdRef.current) return;
        const canvas = document.createElement("canvas");
        canvas.width = decoded.naturalWidth;
        canvas.height = decoded.naturalHeight;
        const context = canvas.getContext("2d");
        if (!context) {
          setErrorCode("renderFailed");
          setBusy(false);
          return;
        }
        if (nextFormat === "image/jpeg") {
          context.fillStyle = surfaceColor();
          context.fillRect(0, 0, canvas.width, canvas.height);
        }
        context.drawImage(decoded, 0, 0);
        const blob = await new Promise<Blob | null>((resolve) => {
          canvas.toBlob(resolve, nextFormat, nextQuality);
        });
        if (requestId !== renderIdRef.current) return;
        if (!blob) {
          setErrorCode("renderFailed");
          setBusy(false);
          return;
        }
        const url = URL.createObjectURL(blob);
        if (cleanUrlRef.current) URL.revokeObjectURL(cleanUrlRef.current);
        cleanUrlRef.current = url;
        setClean({ url, blob, size: blob.size, width: decoded.naturalWidth, height: decoded.naturalHeight });
        setBusy(false);
      } catch {
        if (requestId === renderIdRef.current) {
          setErrorCode("renderFailed");
          setBusy(false);
        }
      }
    },
    [],
  );

  const handleFile = async (candidate: File | undefined) => {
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
      const decoded = await loadImage(url);
      const facts: FileFacts = {
        name: candidate.name,
        type: candidate.type,
        sizeBytes: candidate.size,
        lastModified: candidate.lastModified,
      };
      const next: OriginalImage = {
        facts,
        url,
        width: decoded.naturalWidth,
        height: decoded.naturalHeight,
      };
      bytesRef.current = new Uint8Array(await candidate.arrayBuffer());
      setOriginal(next);
      setScan(scanForExif(bytesRef.current));
      await renderClean(next, resolvedFormat(format, candidate.type), quality);
    } catch {
      URL.revokeObjectURL(url);
      setErrorCode("decodeFailed");
      setBusy(false);
    }
  };

  const handleSample = async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 480;
    const context = canvas.getContext("2d");
    if (!context) return;
    const gradient = context.createLinearGradient(0, 0, 640, 480);
    gradient.addColorStop(0, "#3d7dff");
    gradient.addColorStop(1, "#7ba8ff");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 640, 480);
    context.fillStyle = "#ffffff";
    context.font = "600 30px sans-serif";
    context.fillText("Toolpika sample image", 56, 250);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (blob) await handleFile(new File([blob], "toolpika-sample.png", { type: "image/png" }));
  };

  const handleReset = () => {
    renderIdRef.current += 1;
    bytesRef.current = null;
    setOriginal(null);
    setScan(null);
    setFormat("original");
    setQuality(0.9);
    setClean(null);
    setErrorCode(null);
    setDragging(false);
    if (cleanUrlRef.current) {
      URL.revokeObjectURL(cleanUrlRef.current);
      cleanUrlRef.current = null;
    }
  };

  const changeFormat = (next: OutputChoice) => {
    setFormat(next);
    if (original) void renderClean(original, resolvedFormat(next, original.facts.type), quality);
  };

  const changeQuality = (next: number) => {
    setQuality(next);
    if (original) void renderClean(original, resolvedFormat(format, original.facts.type), next);
  };

  const errorMessage = errorCode
    ? errorCode === "unsupported"
      ? tw("exif-metadata-remover.errorUnsupported")
      : errorCode === "tooLarge"
        ? tw("exif-metadata-remover.errorTooLarge")
        : errorCode === "decodeFailed"
          ? tw("exif-metadata-remover.errorDecode")
          : tw("exif-metadata-remover.errorRender")
    : "";

  const effectiveFormat = original ? resolvedFormat(format, original.facts.type) : "image/png";
  const downloadName = original
    ? `${parseFileName(original.facts.name).base || tw("exif-metadata-remover.defaultFileName")}-clean.${extensionForFormat(effectiveFormat)}`
    : `${tw("exif-metadata-remover.defaultFileName")}-clean.${extensionForFormat(effectiveFormat)}`;

  const dropHandlers = {
    onDragOver: (event: ReactDragEvent<HTMLDivElement>) => { event.preventDefault(); setDragging(true); },
    onDragLeave: () => setDragging(false),
    onDrop: (event: ReactDragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragging(false);
      void handleFile(event.dataTransfer.files[0]);
    },
  };

  const handleInput = (event: ChangeEvent<HTMLInputElement>) => {
    void handleFile(event.target.files?.[0]);
    event.target.value = "";
  };

  const found = Boolean(scan && scan.markers > 0);
  const auditRows: [string, string][] = [
    ["EXIF block", found ? `${scan?.markers} tags found` : "Not present"],
    ["GPS & location", found ? "Removed on re-encode" : "No data"],
    ["Camera model, lens & serial", found ? "Removed on re-encode" : "No data"],
    ["Timestamps & editing software", found ? "Removed on re-encode" : "No data"],
    ["Embedded thumbnail", found ? "Removed on re-encode" : "Not found"],
    ["PNG text chunks", found ? "Removed on re-encode" : "Not found"],
  ];

  return (
    <ToolShell
      slug="exif-metadata-remover"
      title={tw("exif-metadata-remover.title")}
      icon="ShieldCheck"
      sampleLabel={tw("exif-metadata-remover.trySample")}
      resetLabel={t("clear")}
      onSample={() => void handleSample()}
      onReset={handleReset}
      bodyClassName="tp-image-body--5-7"
      ribbonNote={tw("exif-metadata-remover.privacyRibbon")}
      notice={errorMessage || undefined}
      noticeTone="danger"
      input={
        <ToolPane id="exif-source-title" title={tw("exif-metadata-remover.sourceTitle")} actions={
          <ToolBadge tone={original ? "success" : "neutral"}>
            {!original ? t("noImage") : busy ? t("encoding") : t("ready")}
          </ToolBadge>
        }>
          {!original ? (
            <div className="tp-tool-drop" data-dragging={dragging ? "true" : undefined} {...dropHandlers}>
              <Upload aria-hidden="true" />
              <strong>{t("dropImageHere")}</strong>
              <span>{tw("exif-metadata-remover.dropHint")}</span>
              <Button type="button" size="sm" className="tp-tool-drop-btn" onClick={() => fileInputRef.current?.click()}>
                {t("chooseImage")}
              </Button>
              <input
                ref={fileInputRef}
                id="exif-file"
                type="file"
                accept={ACCEPTED_TYPES.join(",")}
                className="sr-only"
                onChange={handleInput}
              />
            </div>
          ) : (
            <Button type="button" variant="secondary" className="tp-full-button" onClick={() => fileInputRef.current?.click()}>
              <Upload aria-hidden="true" />
              {t("replaceImage")}
            </Button>
          )}

          <div className="tp-image-stage" style={{ minHeight: 150 }}>
            {original ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={clean?.url ?? original.url} alt={tw("exif-metadata-remover.previewAlt")} />
            ) : (
              <span className="tp-image-empty">{t("noImage")}</span>
            )}
          </div>

          <ImageMeta parts={original ? [
            { name: original.facts.name },
            formatBytes(original.facts.sizeBytes),
            clean ? `→ ${formatBytes(clean.size)}` : "",
          ].filter(Boolean) : []} />
        </ToolPane>
      }
      result={
        <ToolPane
          id="exif-options-title"
          title={tw("exif-metadata-remover.privacyAudit")}
          actions={<ToolBadge tone={!original ? "neutral" : found ? "warning" : "success"}>
            {!original ? t("noImage") : found ? tw("exif-metadata-remover.scanFound") : tw("exif-metadata-remover.scanNone")}
          </ToolBadge>}
        >
          {!original ? (
            <div className="tp-image-privacy-list">
              {["GPS & Location Coordinates", "Camera Model, Lens & Serial", "Timestamps & Editing Software"].map((line) => (
                <span className="tp-image-privacy-item" key={line}>• {line}</span>
              ))}
            </div>
          ) : (
            <div className="tp-image-tag-table">
              {auditRows.map(([label, value]) => (
                <div className="tp-image-tag-row" key={label}>
                  <span>{label}</span>
                  <span className={`tp-image-tag-status${/^(Not present|No data|Not found)$/u.test(value) ? " is-none" : ""}`}>{value}</span>
                </div>
              ))}
            </div>
          )}

          <p className="tp-tool-hint">{tw("exif-metadata-remover.scanHint")}</p>

          <p className="tp-tool-label" style={{ marginTop: 16 }}>{tw("exif-metadata-remover.outputFormat")}</p>
          <div className="tp-tool-group tp-tool-group--flush">
            <div className="tp-tool-segment" role="tablist" aria-label={tw("exif-metadata-remover.outputFormat")}>
              {([
                { value: "original" as const, label: t("keepOriginal") },
                { value: "image/jpeg" as const, label: "JPEG" },
                { value: "image/webp" as const, label: "WebP" },
              ]).map((item) => (
                <button key={item.value} type="button" role="tab" aria-selected={format === item.value} onClick={() => changeFormat(item.value)}>
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <details className="tp-tool-group tp-tool-group--flush">
            <summary className="tp-tool-group-title cursor-pointer">{tw("exif-metadata-remover.advancedOptions")}</summary>
            <div className="tp-tool-group">
              <div className="flex items-center justify-between gap-2">
                <span className="tp-tool-label">{t("quality")}</span>
                <ToolBadge tone={effectiveFormat === "image/png" ? "neutral" : "accent"}>
                  {effectiveFormat === "image/png" ? tw("exif-metadata-remover.qualityPngHint") : `${Math.round(quality * 100)}%`}
                </ToolBadge>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={quality}
                disabled={!original || effectiveFormat === "image/png"}
                aria-label={t("quality")}
                onChange={(event) => changeQuality(Number(event.target.value))}
                className="w-full accent-[var(--accent-fill)]"
              />
            </div>
          </details>

          {clean ? (
            <div className="flex flex-wrap items-center gap-2">
              <ToolBadge tone="success">{tw("exif-metadata-remover.cleanBanner")}</ToolBadge>
            </div>
          ) : null}

          <Button
            type="button"
            variant={clean ? "default" : "secondary"}
            className={`tp-full-button${clean ? "" : " tp-image-muted"}`}
            disabled={!clean}
            onClick={() => {
              if (!clean) return;
              const link = document.createElement("a");
              link.href = clean.url;
              link.download = downloadName;
              link.click();
            }}
          >
            <Download aria-hidden="true" />
            {tw("exif-metadata-remover.stripDownload")}
          </Button>
        </ToolPane>
      }
    />
  );
}
