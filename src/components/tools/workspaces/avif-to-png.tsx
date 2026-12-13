"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Copy, Download, Image as ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolEmpty, ToolPane, ToolShell } from "../workspace-ui";
import { useToolUi } from "./pdf-i18n";
import { ImageDrop, ImageMeta } from "../image-workspace-ui";
import { StudioCompareStage, type StudioCompareMode } from "./image-studio-ui";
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
  const [sourceUrl, setSourceUrl] = useState("");
  const [compareMode, setCompareMode] = useState<StudioCompareMode>("split");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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
    setSourceUrl("");
    setCompareMode("split");
    setCopied(false);
    try {
      const bytes = new Uint8Array(await candidate.arrayBuffer());
      if (!isAvif(bytes)) throw new Error("not_avif");
      setBitDepth(readAvifBitDepth(bytes));
      const url = URL.createObjectURL(candidate);
      urls.current.push(url);
      setSourceUrl(url);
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
    setSourceUrl("");
    setCompareMode("split");
    setBusy(false);
    setError("");
    setCopied(false);
  };

  const onInput = (event: ChangeEvent<HTMLInputElement>) => {
    void handleFile(event.target.files?.[0]);
    event.target.value = "";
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
          {!pngUrl ? (
            <div className="tp-image-stage h-[320px] w-full flex items-center justify-center overflow-hidden">
              <ImageDrop
                inputRef={fileRef}
                accept="image/avif,.avif"
                title={ui.read("dropTitle", "Drop image here")}
                hint={ui.read("dropHint", "AVIF only")}
                onFile={(candidate) => void handleFile(candidate)}
              />
            </div>
          ) : (
            <StudioCompareStage
              originalSrc={sourceUrl}
              mode={compareMode}
              onModeChange={setCompareMode}
              originalLabel="AVIF"
              editedLabel="PNG"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pngUrl} alt={ui.read("outputLabel", "PNG output")} className="max-w-full max-h-full object-contain" />
            </StudioCompareStage>
          )}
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
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" variant="secondary" size="sm" disabled={!summary} onClick={() => void copy()}>
                <Copy aria-hidden="true" />
                {copied ? ui.read("copiedLabel", "Copied") : ui.read("copyLabel", "Copy")}
              </Button>
            </div>
            <Button
              type="button"
              variant="default"
              className="tp-full-button tp-download-primary bg-indigo-600 hover:bg-indigo-700 text-white"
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
