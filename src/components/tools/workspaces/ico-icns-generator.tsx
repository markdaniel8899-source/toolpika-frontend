"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { AppWindow } from "lucide-react";
import { CopyButton, ToolEmpty, ToolPane, ToolShell, DownloadButton } from "../workspace-ui";
import { useToolUi } from "./pdf-i18n";
import { ImageDrop, ImageMeta } from "../image-workspace-ui";
import { formatBytes } from "./image-studio-utils";
import {
  ICNS_SIZES,
  ICO_SIZES,
  buildIcns,
  buildIco,
  drawIcon,
  icnsType,
  pngBytes,
  sampleIconFile,
} from "./ico-icns-generator.logic";

interface RenderedIcon {
  size: number;
  url: string;
  bytes: number;
}

export default function IcoIcnsGenerator() {
  const ui = useToolUi("ico-icns-generator");
  const tUi = useTranslations("toolUi");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const urls = useRef<string[]>([]);

  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState<HTMLImageElement | null>(null);
  const [rendered, setRendered] = useState<RenderedIcon[]>([]);
  const [ico, setIco] = useState<Uint8Array | null>(null);
  const [icns, setIcns] = useState<Uint8Array | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const clearUrls = () => {
    urls.current.forEach((url) => URL.revokeObjectURL(url));
    urls.current = [];
  };

  useEffect(() => () => clearUrls(), []);

  const reset = () => {
    clearUrls();
    setFile(null);
    setSource(null);
    setRendered([]);
    setIco(null);
    setIcns(null);
    setBusy(false);
    setError("");
  };

  const handleFile = async (candidate: File | undefined) => {
    if (!candidate) return;
    setBusy(true);
    setError("");
    clearUrls();
    setRendered([]);
    setIco(null);
    setIcns(null);
    try {
      const url = URL.createObjectURL(candidate);
      urls.current.push(url);
      const image = await new Promise<HTMLImageElement>((resolve, reject) => {
        const element = new Image();
        element.onload = () => resolve(element);
        element.onerror = () => reject(new Error("decode_failed"));
        element.src = url;
      });

      const allSizes = Array.from(new Set([...ICO_SIZES, ...ICNS_SIZES])).sort((a, b) => a - b);
      const previews: RenderedIcon[] = [];
      const icoImages: { size: number; bytes: Uint8Array }[] = [];
      const icnsImages: { size: number; bytes: Uint8Array }[] = [];

      for (const size of allSizes) {
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("no_context");
        drawIcon(ctx, image, size);
        const bytes = await pngBytes(canvas);
        if (ICO_SIZES.includes(size)) icoImages.push({ size, bytes });
        if (ICNS_SIZES.includes(size)) icnsImages.push({ size, bytes });
        const previewUrl = URL.createObjectURL(new Blob([bytes.slice()], { type: "image/png" }));
        urls.current.push(previewUrl);
        previews.push({ size, url: previewUrl, bytes: bytes.length });
      }

      setFile(candidate);
      setSource(image);
      setRendered(previews);
      setIco(buildIco(icoImages));
      setIcns(buildIcns(icnsImages));
    } catch {
      setFile(null);
      setError(ui.read("errorHint", "That image could not be rendered. Try a PNG, SVG, JPEG or WebP file."));
    } finally {
      setBusy(false);
    }
  };

  const onInput = (event: ChangeEvent<HTMLInputElement>) => {
    void handleFile(event.target.files?.[0]);
    event.target.value = "";
  };

  const stem = (file?.name ?? "icon").replace(/\.[^.]+$/u, "") || "icon";

  const summary = rendered.length
    ? `${rendered.length} sizes rendered from ${file?.name ?? "icon"}. ICO ${ico?.length ?? 0} B, ICNS ${icns?.length ?? 0} B.`
    : "";

  const sizeReport = rendered.length
    ? [
        `Source: ${file?.name ?? "icon"}`,
        `ICO bytes: ${ico?.length ?? 0}`,
        `ICNS bytes: ${icns?.length ?? 0}`,
        ...rendered.map((icon) => `${icon.size} px: ${icon.bytes} bytes`),
      ].join("\n")
    : "";

  return (
    <ToolShell
      slug="ico-icns-generator"
      title={ui.read("title", "ICO and ICNS Generator")}
      icon="AppWindow"
      sampleLabel={ui.read("sampleLabel", "Try sample")}
      resetLabel={ui.read("clearLabel", "Clear")}
      onSample={() => void sampleIconFile().then((sample) => handleFile(sample)).catch(() => setError(ui.read("errorHint", "The sample could not be generated in this browser.")))}
      onReset={reset}
      bodyClassName="tp-image-body--6-6"
      ribbonNote={ui.read("ribbonNote", "Processed 100% locally in your browser.")}
      input={
        <ToolPane id="icon-input" title={ui.read("inputLabel", "Source image")}>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg" className="sr-only" onChange={onInput} />
          <div className="tp-image-stage h-[320px] w-full flex items-center justify-center overflow-hidden">
            {source ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={source.src} alt={ui.read("inputLabel", "Source image")} className="max-w-full max-h-full object-contain" />
            ) : (
              <ImageDrop
                inputRef={fileRef}
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                title={ui.read("dropTitle", "Drop image here")}
                hint={ui.read("dropHint", "PNG, SVG, JPEG or WebP · a square logo works best")}
                onFile={(candidate) => void handleFile(candidate)}
              />
            )}
          </div>
          <ImageMeta parts={file ? [
            { name: file.name },
            formatBytes(file.size),
            source ? `${source.naturalWidth} x ${source.naturalHeight} px` : "",
          ] : []} />
          {error ? <p className="tp-tool-error" role="alert">{error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="icon-output"
          title={ui.read("outputLabel", "Icon bundles")}
        >
          <div className="flex flex-col gap-3">
            {!rendered.length ? (
              <ToolEmpty
                icon={<AppWindow aria-hidden="true" />}
                title={ui.read("resultLabel", "No bundles yet")}
                hint={ui.read("emptyHint", "Load an image to render the Windows ICO and macOS ICNS sizes.")}
              />
            ) : (
              <>
                <p className="tp-tool-hint">{summary}</p>
                <div className="flex flex-wrap items-end gap-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg)] p-3">
                  {rendered.map((icon) => (
                    <figure key={icon.size} className="flex flex-col items-center gap-1">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={icon.url}
                        alt={`${icon.size} pixel icon preview`}
                        width={icon.size <= 32 ? icon.size : 48}
                        height={icon.size <= 32 ? icon.size : 48}
                        style={{ width: icon.size <= 32 ? icon.size : 48, height: icon.size <= 32 ? icon.size : 48 }}
                        className="rounded-[6px] border border-[var(--border)] object-contain"
                      />
                      <figcaption className="text-[10px] text-[var(--muted)]">{icon.size}px</figcaption>
                    </figure>
                  ))}
                </div>
                <div className="tp-studio-table scrollbar-thin">
                  {rendered.map((icon) => (
                    <div className="tp-studio-meta-row" key={`row-${icon.size}`}>
                      <span>{icon.size} px</span>
                      <b>{formatBytes(icon.bytes)}</b>
                    </div>
                  ))}
                </div>
              </>
            )}
            <div className="flex flex-wrap justify-center gap-2">
              <DownloadButton
                content={ico ? new Blob([ico.slice()], { type: "image/x-icon" }) : null}
                fileName={`${stem}.ico`}
                mimeType="image/x-icon"
                label={ui.read("downloadIcoLabel", "Download ICO")}
                disabled={!ico}
                variant="primary"
              />
              <DownloadButton
                content={icns ? new Blob([icns.slice()], { type: "image/icns" }) : null}
                fileName={`${stem}.icns`}
                mimeType="image/icns"
                label={ui.read("downloadIcnsLabel", "Download ICNS")}
                disabled={!icns}
                variant="primary"
              />
              <CopyButton
                text={sizeReport}
                label={ui.read("copyLabel", "Copy")}
                copiedLabel={tUi("copied")}
              />
            </div>
            <p className="tp-tool-hint">
              {ui.read("bundleNote", "ICO entries use the Windows directory format. ICNS entries use the macOS chunk format with PNG payloads.")}
              {ICNS_SIZES.map((size) => ` ${size}: ${icnsType(size)}`).join(",")}.
            </p>
          </div>
        </ToolPane>
      }
    />
  );
}
