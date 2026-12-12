"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Ruler, Upload } from "lucide-react";
import { ToolBadge, ToolEmpty, ToolPane, ToolShell, DownloadButton } from "../workspace-ui";
import { useToolUi } from "./pdf-i18n";
import { ImageMeta } from "../image-workspace-ui";
import { formatBytes, loadImage } from "./image-studio-utils";
import {
  createSampleDpiPng,
  inspectPrint,
  PAPER_SIZES,
  reportRows,
  type PrintInfo,
} from "./print-dpi-validator.logic";

export default function PrintDpiValidator() {
  const ui = useToolUi("print-dpi-validator");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<PrintInfo | null>(null);
  const [targetDpi, setTargetDpi] = useState(300);
  const [paper, setPaper] = useState("a4");
  const [customWidth, setCustomWidth] = useState(8);
  const [customHeight, setCustomHeight] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleFile = async (candidate: File | undefined) => {
    if (!candidate) return;
    setBusy(true);
    setError("");
    setInfo(null);
    try {
      const bytes = new Uint8Array(await candidate.arrayBuffer());
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      const url = URL.createObjectURL(candidate);
      urlRef.current = url;
      const image = await loadImage(url);
      setFile(candidate);
      setInfo(inspectPrint(bytes, { width: image.naturalWidth, height: image.naturalHeight }));
    } catch {
      setError(ui.read("errorHint", "That image could not be decoded. Try a PNG, JPEG, WebP or AVIF file."));
      setFile(null);
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setFile(null);
    setInfo(null);
    setTargetDpi(300);
    setPaper("a4");
    setCustomWidth(8);
    setCustomHeight(10);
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

  const selected = PAPER_SIZES.find((entry) => entry.key === paper);
  const printWidth = selected?.width ?? customWidth;
  const printHeight = selected?.height ?? customHeight;
  const rows = info ? reportRows(info, targetDpi, printWidth, printHeight) : [];
  const passes = rows.find((row) => row.label.startsWith("Meets"))?.ok === true;

  const text = info ? JSON.stringify({
    file: file?.name ?? "",
    pixels: `${info.width} x ${info.height}`,
    taggedDpi: info.dpi,
    targetDpi,
    printSize: `${printWidth} x ${printHeight} in`,
    rows,
  }, null, 2) : "";

  const copy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // Report remains visible on screen.
    }
  };

  return (
    <ToolShell
      slug="print-dpi-validator"
      title={ui.read("title", "Print DPI Validator")}
      icon="Ruler"
      sampleLabel={ui.read("sampleLabel", "Try sample")}
      resetLabel={ui.read("clearLabel", "Clear")}
      onSample={() => void createSampleDpiPng().then((sample) => handleFile(sample)).catch(() => setError(ui.read("errorHint", "The sample could not be generated in this browser.")))}
      onReset={reset}
      bodyClassName="tp-image-body--6-6"
      ribbonNote={ui.read("ribbonNote", "Processed 100% locally in your browser.")}
      input={
        <ToolPane id="print-dpi-input" title={ui.read("inputLabel", "Image to check")}>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/avif,.png,.jpg,.webp,.avif" className="sr-only" onChange={onInput} />
          <div className="tp-image-stage h-[300px] w-full flex items-center justify-center overflow-hidden" {...drop}>
            <button
              type="button"
              className="tp-image-stage-drop tp-image-stage-drop--actions"
              data-dragging={dragging ? "true" : undefined}
              onClick={() => fileRef.current?.click()}
            >
              <Upload aria-hidden="true" />
              <strong>{file ? file.name : ui.read("inputLabel", "Image to check")}</strong>
              <small>{ui.read("emptyHint", "Drop an image here or choose one to check its print resolution.")}</small>
              <span className="tp-image-stage-badge">DPI and PPI</span>
            </button>
          </div>
          <ImageMeta parts={file ? [
            { name: file.name },
            info ? `${info.width} x ${info.height}` : "",
            formatBytes(file.size),
          ] : []} />
          {error ? <p className="tp-tool-error" role="alert">{error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="print-dpi-output"
          title={ui.read("outputLabel", "Print check")}
          actions={
            <ToolBadge tone={busy ? "accent" : !info ? "neutral" : passes ? "success" : "warning"}>
              {busy ? ui.read("busyLabel", "Checking") : !info ? ui.read("resultLabel", "Waiting") : passes ? ui.read("statusReady", "Pass") : ui.read("resultLabel", "Below target")}
            </ToolBadge>
          }
        >
          <div className="flex flex-col gap-3">
            <label className="tp-studio-field" htmlFor="print-target-dpi">
              <span className="tp-tool-label">{ui.read("targetDpiLabel", "Target DPI")}</span>
              <input
                id="print-target-dpi"
                type="number"
                min={24}
                max={2400}
                className="tp-field-input"
                value={targetDpi}
                onChange={(event) => setTargetDpi(Math.max(24, Math.min(2400, Number(event.target.value) || 24)))}
              />
            </label>
            <div className="tp-studio-field">
              <span className="tp-tool-label">{ui.read("paperLabel", "Print size")}</span>
              <div className="tp-image-pills">
                {PAPER_SIZES.map((entry) => (
                  <button
                    key={entry.key}
                    type="button"
                    className="tp-image-pill"
                    aria-pressed={paper === entry.key}
                    onClick={() => setPaper(entry.key)}
                  >
                    {entry.label}
                  </button>
                ))}
                <button
                  type="button"
                  className="tp-image-pill"
                  aria-pressed={paper === "custom"}
                  onClick={() => setPaper("custom")}
                >
                  {ui.read("customLabel", "Custom")}
                </button>
              </div>
            </div>
            {paper === "custom" ? (
              <div className="grid grid-cols-2 gap-3">
                <label className="tp-studio-field" htmlFor="print-width">
                  <span className="tp-tool-label">{ui.read("widthLabel", "Width (in)")}</span>
                  <input id="print-width" type="number" min={0.5} step={0.1} className="tp-field-input" value={customWidth} onChange={(event) => setCustomWidth(Math.max(0.5, Number(event.target.value) || 0.5))} />
                </label>
                <label className="tp-studio-field" htmlFor="print-height">
                  <span className="tp-tool-label">{ui.read("heightLabel", "Height (in)")}</span>
                  <input id="print-height" type="number" min={0.5} step={0.1} className="tp-field-input" value={customHeight} onChange={(event) => setCustomHeight(Math.max(0.5, Number(event.target.value) || 0.5))} />
                </label>
              </div>
            ) : null}

            {!info ? (
              <ToolEmpty
                icon={<Ruler aria-hidden="true" />}
                title={ui.read("resultLabel", "No check yet")}
                hint={ui.read("emptyHint", "Load an image to compare its pixels with your print size.")}
              />
            ) : (
              <>
                <p className="tp-tool-hint">{info.note}</p>
                <div className="tp-studio-table">
                  {rows.map((row) => (
                    <div className="tp-studio-meta-row" key={row.label}>
                      <span>{row.label}</span>
                      <b>{row.value}</b>
                    </div>
                  ))}
                </div>
              </>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="tp-tool-drop-btn" disabled={!text} onClick={() => void copy()}>
                {copied ? ui.read("copyLabel", "Copied") : ui.read("copyLabel", "Copy report")}
              </button>
              <DownloadButton
                content={text}
                fileName={`${(file?.name ?? "image").replace(/\.[^.]+$/u, "")}-print-check.json`}
                mimeType="application/json"
                label={ui.read("downloadLabel", "Download report")}
                variant="default"
                className="tp-full-button"
                disabled={!text}
              />
            </div>
          </div>
        </ToolPane>
      }
    />
  );
}
