"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { FileSearch, Upload } from "lucide-react";
import { ToolBadge, ToolEmpty, ToolPane, ToolShell, DownloadButton } from "../workspace-ui";
import { useToolUi } from "./pdf-i18n";
import { ImageMeta } from "../image-workspace-ui";
import { formatBytes } from "./image-studio-utils";
import { inspectAvif, sampleAvifFile, type AvifMeta } from "./avif-metadata-inspector.logic";

export default function AvifMetadataInspector() {
  const ui = useToolUi("avif-metadata-inspector");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [meta, setMeta] = useState<AvifMeta | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleFile = async (candidate: File | undefined) => {
    if (!candidate) return;
    setBusy(true);
    setError("");
    setMeta(null);
    try {
      const bytes = new Uint8Array(await candidate.arrayBuffer());
      const signature = String.fromCharCode(...bytes.subarray(4, 8));
      if (signature !== "ftyp") throw new Error("not_iso");
      setFile(candidate);
      setMeta(inspectAvif(bytes));
    } catch {
      setFile(null);
      setError(ui.read("errorHint", "This does not look like an AVIF container. Choose a real .avif file."));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setFile(null);
    setMeta(null);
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

  const json = meta ? JSON.stringify({
    file: file?.name ?? "",
    sizeBytes: file?.size ?? 0,
    brands: meta.brands,
    width: meta.width,
    height: meta.height,
    bitDepth: meta.bitDepth,
    colorType: meta.colorType,
    primaries: meta.primaries,
    transfer: meta.transfer,
    matrix: meta.matrix,
    alpha: meta.alpha,
    rotation: meta.rotation,
    items: meta.items,
    extents: meta.extents,
  }, null, 2) : "";

  const copy = async () => {
    if (!json) return;
    try {
      await navigator.clipboard.writeText(json);
      setCopied(true);
    } catch {
      // Text remains selectable in the report table.
    }
  };

  return (
    <ToolShell
      slug="avif-metadata-inspector"
      title={ui.read("title", "AVIF Metadata Inspector")}
      icon="Info"
      sampleLabel={ui.read("sampleLabel", "Try sample")}
      resetLabel={ui.read("clearLabel", "Clear")}
      onSample={() => void handleFile(sampleAvifFile())}
      onReset={reset}
      bodyClassName="tp-image-body--6-6"
      ribbonNote={ui.read("ribbonNote", "Processed 100% locally in your browser.")}
      input={
        <ToolPane id="avif-metadata-input" title={ui.read("inputLabel", "AVIF file")}>
          <input ref={fileRef} type="file" accept="image/avif,.avif" className="sr-only" onChange={onInput} />
          <div className="tp-image-stage h-[320px] w-full flex items-center justify-center overflow-hidden" {...drop}>
            <button
              type="button"
              className="tp-image-stage-drop tp-image-stage-drop--actions"
              data-dragging={dragging ? "true" : undefined}
              onClick={() => fileRef.current?.click()}
            >
              <Upload aria-hidden="true" />
              <strong>{file ? file.name : ui.read("inputLabel", "AVIF file")}</strong>
              <small>{ui.read("emptyHint", "Drop an AVIF file here or choose one to read its boxes.")}</small>
              <span className="tp-image-stage-badge">ISO BMFF</span>
            </button>
          </div>
          <ImageMeta parts={file ? [
            { name: file.name },
            formatBytes(file.size),
            meta?.width && meta.height ? `${meta.width} x ${meta.height}` : "",
          ] : []} />
          {error ? <p className="tp-tool-error" role="alert">{error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="avif-metadata-output"
          title={ui.read("outputLabel", "Container report")}
          actions={
            <ToolBadge tone={busy ? "accent" : meta ? "success" : "neutral"}>
              {busy ? ui.read("busyLabel", "Reading") : meta ? ui.read("statusReady", "Ready") : ui.read("resultLabel", "Waiting")}
            </ToolBadge>
          }
        >
          <div className="flex flex-col gap-3">
            {!meta ? (
              <ToolEmpty
                icon={<FileSearch aria-hidden="true" />}
                title={ui.read("resultLabel", "No report yet")}
                hint={ui.read("emptyHint", "Load an AVIF file to inspect its brands, colour box and item layout.")}
              />
            ) : (
              <div className="tp-studio-table" style={{ maxHeight: 330 }}>
                {meta.rows.map((row) => (
                  <div className="tp-studio-meta-row" key={row.label}>
                    <span>{row.label}</span>
                    <b>{row.value}</b>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="tp-tool-drop-btn" disabled={!json} onClick={() => void copy()}>
                {copied ? ui.read("copyLabel", "Copied") : ui.read("copyLabel", "Copy JSON")}
              </button>
            </div>
            <DownloadButton
              content={json}
              fileName={`${(file?.name ?? "image").replace(/\.[^.]+$/u, "")}-avif-meta.json`}
              mimeType="application/json"
              label={ui.read("downloadLabel", "Download JSON")}
              variant="default"
              className="tp-full-button"
              disabled={!json}
            />
          </div>
        </ToolPane>
      }
    />
  );
}
