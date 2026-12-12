"use client";

import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { Palette, Upload } from "lucide-react";
import { ToolBadge, ToolEmpty, ToolPane, ToolShell, DownloadButton } from "../workspace-ui";
import { useToolUi } from "./pdf-i18n";
import { ImageMeta } from "../image-workspace-ui";
import { formatBytes } from "./image-studio-utils";
import { createSampleIccJpeg, inspectIcc, profileFileName, type IccReport } from "./icc-profile-checker.logic";

export default function IccProfileChecker() {
  const ui = useToolUi("icc-profile-checker");
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<IccReport | null>(null);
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
    setReport(null);
    try {
      const bytes = new Uint8Array(await candidate.arrayBuffer());
      const result = await inspectIcc(bytes);
      if (result.kind === "unknown" && !result.found) {
        setError(ui.read("errorHint", "Choose a PNG, JPEG, WebP or AVIF file to inspect its ICC profile."));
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

  const drop = {
    onDragOver: (event: DragEvent<HTMLDivElement>) => { event.preventDefault(); setDragging(true); },
    onDragLeave: () => setDragging(false),
    onDrop: (event: DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragging(false);
      void handleFile(event.dataTransfer.files?.[0]);
    },
  };

  const text = report ? JSON.stringify({
    file: file?.name ?? "",
    container: report.kind,
    found: report.found,
    fields: report.fields,
    checks: report.checks,
    note: report.note,
  }, null, 2) : "";

  const copy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // Report stays visible on screen.
    }
  };

  const stem = (file?.name ?? "profile").replace(/\.[^.]+$/u, "") || "profile";

  return (
    <ToolShell
      slug="icc-profile-checker"
      title={ui.read("title", "ICC Profile Checker")}
      icon="Palette"
      sampleLabel={ui.read("sampleLabel", "Try sample")}
      resetLabel={ui.read("clearLabel", "Clear")}
      onSample={() => void createSampleIccJpeg().then((sample) => handleFile(sample)).catch(() => setError(ui.read("errorHint", "The sample could not be generated in this browser.")))}
      onReset={reset}
      bodyClassName="tp-image-body--6-6"
      ribbonNote={ui.read("ribbonNote", "Processed 100% locally in your browser.")}
      input={
        <ToolPane id="icc-input" title={ui.read("inputLabel", "Image file")}>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/avif,.png,.jpg,.webp,.avif" className="sr-only" onChange={onInput} />
          <div className="tp-image-stage h-[320px] w-full flex items-center justify-center overflow-hidden" {...drop}>
            <button
              type="button"
              className="tp-image-stage-drop tp-image-stage-drop--actions"
              data-dragging={dragging ? "true" : undefined}
              onClick={() => fileRef.current?.click()}
            >
              <Upload aria-hidden="true" />
              <strong>{file ? file.name : ui.read("inputLabel", "Image file")}</strong>
              <small>{ui.read("emptyHint", "Drop an image here or choose one to read its embedded colour profile.")}</small>
              <span className="tp-image-stage-badge">PNG - JPEG - WebP - AVIF</span>
            </button>
          </div>
          <ImageMeta parts={file ? [
            { name: file.name },
            formatBytes(file.size),
            report?.kind.toUpperCase() ?? "",
          ] : []} />
          {error ? <p className="tp-tool-error" role="alert">{error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="icc-output"
          title={ui.read("outputLabel", "ICC report")}
          actions={
            <ToolBadge tone={busy ? "accent" : report?.found ? "success" : "neutral"}>
              {busy ? ui.read("busyLabel", "Reading") : report?.found ? ui.read("statusReady", "Profile found") : report ? ui.read("resultLabel", "No profile") : ui.read("resultLabel", "Waiting")}
            </ToolBadge>
          }
        >
          <div className="flex flex-col gap-3">
            {!report ? (
              <ToolEmpty
                icon={<Palette aria-hidden="true" />}
                title={ui.read("resultLabel", "No report yet")}
                hint={ui.read("emptyHint", "Load an image to check whether it carries an ICC profile.")}
              />
            ) : (
              <>
                <p className="tp-tool-hint">{report.note}</p>
                {report.fields.length ? (
                  <div className="tp-studio-table">
                    {report.fields.map((field) => (
                      <div className="tp-studio-meta-row" key={field.label}>
                        <span>{field.label}</span>
                        <b>{field.value}</b>
                      </div>
                    ))}
                  </div>
                ) : null}
                {report.checks.length ? (
                  <div className="tp-studio-table">
                    {report.checks.map((check) => (
                      <div className="tp-studio-meta-row" key={check.label}>
                        <span>{check.label}</span>
                        <b>{check.ok ? ui.read("statusReady", "Pass") : check.detail}</b>
                      </div>
                    ))}
                  </div>
                ) : null}
              </>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="tp-tool-drop-btn" disabled={!text} onClick={() => void copy()}>
                {copied ? ui.read("copyLabel", "Copied") : ui.read("copyLabel", "Copy report")}
              </button>
              <DownloadButton
                content={text}
                fileName={`${stem}-icc-report.json`}
                mimeType="application/json"
                label={ui.read("downloadLabel", "Download report")}
                disabled={!text}
              />
            </div>
            <DownloadButton
              content={report?.profile ? new Blob([new Uint8Array(report.profile)]) : null}
              fileName={profileFileName(stem)}
              mimeType="application/vnd.iccprofile"
              label={ui.read("downloadLabel", "Download ICC profile")}
              variant="default"
              className="tp-full-button"
              disabled={!report?.profile}
            />
          </div>
        </ToolPane>
      }
    />
  );
}
