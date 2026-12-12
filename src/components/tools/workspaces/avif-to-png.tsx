"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Copy, Download, Image as ImageIcon, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolBadge, ToolEmpty, ToolPane, ToolShell } from "../workspace-ui";
import { useToolUi } from "./pdf-i18n";
import { ImageMeta } from "../image-workspace-ui";
import {
  decodeImage,
  encodePng,
  formatBytes,
  isAvif,
  readAvifBitDepth,
  sampleAvif,
  stem,
} from "./avif-to-png.logic";

export default function AvifToPng() {
  const ui = useToolUi("avif-to-png");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const urls = useRef<string[]>([]);

  const [file, setFile] = useState<File | null>(null);
  const [dimensions, setDimensions] = useState("");
  const [bitDepth, setBitDepth] = useState("");
  const [png, setPng] = useState<Blob | null>(null);
  const [pngUrl, setPngUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const clearUrls = () => {
    urls.current.forEach((url) => URL.revokeObjectURL(url));
    urls.current = [];
  };

  const handleFile = async (candidate: File | undefined) => {
    if (!candidate) return;
    setBusy(true);
    setError("");
    setPng(null);
    setPngUrl("");
    setCopied(false);
    try {
      const bytes = new Uint8Array(await candidate.arrayBuffer());
      if (!isAvif(bytes)) throw new Error("not_avif");
      setBitDepth(readAvifBitDepth(bytes));
      const url = URL.createObjectURL(candidate);
      urls.current.push(url);
      const image = await decodeImage(url);
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("no_context");
      ctx.drawImage(image, 0, 0);
      const blob = await encodePng(canvas);
      if (!blob) throw new Error("encode_failed");
      const outUrl = URL.createObjectURL(blob);
      urls.current.push(outUrl);
      setFile(candidate);
      setDimensions(`${image.naturalWidth} x ${image.naturalHeight}`);
      setPng(blob);
      setPngUrl(outUrl);
    } catch {
      setFile(null);
      setError(ui.read("errorHint", "That file could not be decoded as AVIF. Try a different image."));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    clearUrls();
    setFile(null);
    setDimensions("");
    setBitDepth("");
    setPng(null);
    setPngUrl("");
    setBusy(false);
    setError("");
    setCopied(false);
  };

  const onInput = (event: ChangeEvent<HTMLInputElement>) => {
    void handleFile(event.target.files?.[0]);
    event.target.value = "";
  };

  const drop = {
    onDragOver: (event: DragEvent<HTMLDivElement>) => { event.preventDefault(); setDragging(true); },
    onDragLeave: () => setDragging(false),
    onDrop: (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragging(false);
      void handleFile(event.dataTransfer.files?.[0]);
    },
  };

  const summary = png
    ? `${stem(file?.name ?? "image")}: ${dimensions} px, ${bitDepth || "unknown depth"}, ${formatBytes(file?.size ?? 0)} AVIF to ${formatBytes(png.size)} PNG`
    : "";

  const copy = async () => {
    if (!summary) return;
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
    } catch {
      // The text stays selectable when clipboard access is blocked.
    }
  };

  return (
    <ToolShell
      slug="avif-to-png"
      title={ui.read("title", "AVIF to PNG")}
      icon="Image"
      sampleLabel={ui.read("sampleLabel", "Try sample")}
      resetLabel={ui.read("clearLabel", "Clear")}
      onSample={() => void sampleAvif().then((sample) => handleFile(sample))}
      onReset={reset}
      bodyClassName="tp-image-body--6-6"
      ribbonNote={ui.read("ribbonNote", "Processed 100% locally in your browser.")}
      input={
        <ToolPane id="avif-to-png-input" title={ui.read("inputLabel", "Source AVIF")}>
          <input ref={fileRef} type="file" accept="image/avif,.avif" className="sr-only" onChange={onInput} />
          <div className="tp-image-stage h-[320px] w-full flex items-center justify-center overflow-hidden" {...drop}>
            {!pngUrl ? (
              <button
                type="button"
                className="tp-image-stage-drop tp-image-stage-drop--actions"
                data-dragging={dragging ? "true" : undefined}
                onClick={() => fileRef.current?.click()}
              >
                <Upload aria-hidden="true" />
                <strong>{ui.read("inputLabel", "Source AVIF")}</strong>
                <small>{ui.read("emptyHint", "Drop an AVIF file here or choose one to convert it to PNG.")}</small>
                <span className="tp-image-stage-badge">AVIF to PNG</span>
              </button>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={pngUrl} alt={ui.read("outputLabel", "PNG output")} className="max-w-full max-h-full object-contain" />
            )}
          </div>
          <ImageMeta parts={file ? [
            { name: file.name },
            dimensions,
            bitDepth,
            formatBytes(file.size),
            "to",
            formatBytes(png?.size ?? 0),
          ] : []} />
          {error ? <p className="tp-tool-error" role="alert">{error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="avif-to-png-output"
          title={ui.read("outputLabel", "PNG output")}
          actions={
            <ToolBadge tone={busy ? "accent" : png ? "success" : "neutral"}>
              {busy ? ui.read("busyLabel", "Converting") : png ? ui.read("statusReady", "Ready") : ui.read("resultLabel", "Waiting")}
            </ToolBadge>
          }
        >
          <div className="flex flex-col gap-3">
            {!png ? (
              <ToolEmpty
                icon={<ImageIcon aria-hidden="true" />}
                title={ui.read("resultLabel", "No PNG yet")}
                hint={ui.read("emptyHint", "Load an AVIF file to create a lossless PNG copy.")}
              />
            ) : (
              <p className="tp-tool-hint">{summary}</p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" size="sm" disabled={!summary} onClick={() => void copy()}>
                <Copy aria-hidden="true" />
                {copied ? ui.read("copyLabel", "Copied") : ui.read("copyLabel", "Copy")}
              </Button>
            </div>
            <Button
              type="button"
              variant={png ? "default" : "secondary"}
              className={`tp-full-button${png ? "" : " tp-image-muted"}`}
              disabled={!png}
              onClick={() => {
                if (!png || !file) return;
                const url = URL.createObjectURL(png);
                const link = document.createElement("a");
                link.href = url;
                link.download = `${stem(file.name)}.png`;
                link.click();
                URL.revokeObjectURL(url);
              }}
            >
              <Download aria-hidden="true" />
              {ui.read("downloadLabel", "Download PNG")}
            </Button>
          </div>
        </ToolPane>
      }
    />
  );
}
