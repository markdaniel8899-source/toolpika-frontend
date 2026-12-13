"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Scan } from "lucide-react";
import { ToolEmpty, ToolPane, ToolShell, DownloadButton } from "../workspace-ui";
import { useToolUi } from "./pdf-i18n";
import { ImageDrop, ImageMeta, ImagePreview } from "../image-workspace-ui";
import { formatBytes } from "./image-studio-utils";
import { createSampleHeic, inspectHeicExif, type HeicExifReport } from "./heic-exif-inspector.logic";

export default function HeicExifInspector() {
  const ui = useToolUi("heic-exif-inspector");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<HeicExifReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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
    setReport(null);
    setCopied(false);
    try {
      const bytes = new Uint8Array(await candidate.arrayBuffer());
      const result = inspectHeicExif(bytes);
      if (!result.brands.length && !result.items.length) {
        setError(ui.read("errorHint", "That file does not look like a HEIC or HEIF container."));
        setFile(candidate);
        setReport(result);
        return;
      }
      setFile(candidate);
      setReport(result);
    } catch {
      setError(ui.read("errorHint", "That file could not be read."));
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setFile(null);
    setReport(null);
    setBusy(false);
    setError("");
    setCopied(false);
  };

  const onInput = (event: ChangeEvent<HTMLInputElement>) => {
    void handleFile(event.target.files?.[0]);
    event.target.value = "";
  };

  const text = report
    ? JSON.stringify({
      file: file?.name ?? "",
      brands: report.brands,
      items: report.items,
      width: report.width,
      height: report.height,
      exifPresent: report.exifPresent,
      exifBytes: report.tiffBytes,
      fields: report.fields,
      tags: report.tags,
      note: report.note,
    }, null, 2)
    : "";

  const copy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // The report stays visible on screen.
    }
  };

  const stem = (file?.name ?? "photo").replace(/\.[^.]+$/u, "") || "photo";

  return (
    <ToolShell
      slug="heic-exif-inspector"
      title={ui.read("title", "HEIC EXIF Inspector")}
      icon="Scan"
      sampleLabel={ui.read("sampleLabel", "Try sample")}
      resetLabel={ui.read("clearLabel", "Clear")}
      onSample={() => {
        try {
          void handleFile(createSampleHeic());
        } catch {
          setError(ui.read("errorHint", "The sample could not be generated in this browser."));
        }
      }}
      onReset={reset}
      bodyClassName="tp-image-body--6-6"
      ribbonNote={ui.read("ribbonNote", "Processed 100% locally in your browser.")}
      input={
        <ToolPane id="heic-input" title={ui.read("inputLabel", "HEIC file")}>
          <input ref={fileRef} type="file" accept="image/heic,image/heif,.heic,.heif" className="sr-only" onChange={onInput} />
          <div className="tp-image-stage h-[320px] w-full flex items-center justify-center overflow-hidden">
            {file ? (
              <ImagePreview file={file} alt={ui.read("inputLabel", "HEIC file")} />
            ) : (
              <ImageDrop
                inputRef={fileRef}
                accept="image/heic,image/heif,.heic,.heif"
                title={ui.read("dropTitle", "Drop image here")}
                hint={ui.read("dropHint", "HEIC or HEIF")}
                onFile={(candidate) => void handleFile(candidate)}
              />
            )}
          </div>
          <ImageMeta parts={file ? [
            { name: file.name },
            formatBytes(file.size),
            report?.width && report?.height ? `${report.width} x ${report.height} px` : "",
          ] : []} />
          {error ? <p className="tp-tool-error" role="alert">{error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="heic-output"
          title={ui.read("outputLabel", "HEIC metadata")}
        >
          <div className="flex flex-col gap-3">
            {!report ? (
              <ToolEmpty
                icon={<Scan aria-hidden="true" />}
                title={ui.read("resultLabel", "No metadata yet")}
                hint={ui.read("emptyHint", "Load a HEIC file to read its camera, lens and exposure fields.")}
              />
            ) : (
              <>
                <p className="tp-tool-hint">{report.note}</p>
                {report.fields.length ? (
                  <div className="tp-studio-table scrollbar-thin">
                    {report.fields.map((field) => (
                      <div className="tp-studio-meta-row" key={field.label}>
                        <span>{field.label}</span>
                        <b>{field.value}</b>
                      </div>
                    ))}
                  </div>
                ) : null}
                {report.tags.length ? (
                  <div className="tp-studio-table scrollbar-thin">
                    {report.tags.map((tag) => (
                      <div className="tp-studio-meta-row" key={`${tag.label}-${tag.value}`}>
                        <span>{tag.label}</span>
                        <b>{tag.value}</b>
                      </div>
                    ))}
                  </div>
                ) : null}
                {report.items.length ? (
                  <div className="tp-studio-table scrollbar-thin">
                    {report.items.map((item) => (
                      <div className="tp-studio-meta-row" key={item.id}>
                        <span>{item.name || item.type || `Item ${item.id}`}</span>
                        <b>{item.type || "-"}</b>
                      </div>
                    ))}
                  </div>
                ) : null}
              </>
            )}
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className="tp-tool-drop-btn" disabled={!text} onClick={() => void copy()}>
                {copied ? ui.read("copiedLabel", "Copied") : ui.read("copyLabel", "Copy")}
              </button>
              <DownloadButton
                content={text}
                fileName={`${stem}-heic-report.json`}
                mimeType="application/json"
                label={ui.read("downloadLabel", "Download report")}
                variant="primary"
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
