"use client";

import type { ReactNode } from "react";
import { Download } from "lucide-react";
import { ToolPane, ToolShell } from "../workspace-ui";

/** A determinate 0 to 100 percent bar with a live status line. */
export function MediaProgress({ progress, label }: { progress: number; label: string }) {
  const value = Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <div className="tp-media-progress" role="status" aria-live="polite">
      <div className="tp-media-progress-head">
        <span>{label}</span>
        <span>{value}%</span>
      </div>
      <div className="tp-media-progress-track">
        <span style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

/** Compact metadata pill: format, sample rate or resolution, duration, size. */
export function MediaInfoPill({ parts }: { parts: string[] }) {
  return (
    <div className="tp-media-info">
      {parts.filter(Boolean).map((part) => (
        <span key={part}>{part}</span>
      ))}
    </div>
  );
}

/** Primary indigo export button, deliberately without any divider above it. */
export function MediaDownload({
  label,
  onClick,
  disabled,
  busy,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      className="tp-media-download"
      onClick={onClick}
      disabled={disabled || busy}
    >
      <Download className="h-4 w-4" aria-hidden="true" />
      {busy ? "Processing" : label}
    </button>
  );
}

/**
 * The shared media workspace: a wide visual stage on the left and a narrow
 * control rail on the right. Every audio and video tool uses this same shell.
 */
export function MediaShell({
  slug,
  title,
  icon,
  sampleLabel,
  clearLabel,
  onSample,
  onReset,
  ribbonNote,
  stageTitle,
  controlTitle,
  stage,
  controls,
  notice,
  noticeTone = "warning",
}: {
  slug: string;
  title: string;
  icon: string;
  sampleLabel: string;
  clearLabel: string;
  onSample: () => void;
  onReset: () => void;
  ribbonNote?: string;
  stageTitle: string;
  controlTitle: string;
  stage: ReactNode;
  controls: ReactNode;
  notice?: string;
  noticeTone?: "warning" | "danger";
}) {
  return (
    <ToolShell
      slug={slug}
      title={title}
      icon={icon}
      sampleLabel={sampleLabel}
      resetLabel={clearLabel}
      onSample={onSample}
      onReset={onReset}
      bodyClassName="tp-media-body"
      ribbonNote={ribbonNote ?? "Processed 100% locally in your browser. Media files never leave your device."}
      notice={notice}
      noticeTone={noticeTone}
      input={<ToolPane id={`${slug}-stage-title`} title={stageTitle}>{stage}</ToolPane>}
      result={<ToolPane id={`${slug}-controls-title`} title={controlTitle} result>{controls}</ToolPane>}
    />
  );
}

/** Download a blob with a clean object URL lifecycle. */
export function downloadMedia(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Format seconds as mm:ss.ms for precise media edits. */
export function formatTime(seconds: number, millis = false): string {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe - minutes * 60;
  const whole = Math.floor(rest);
  const ms = Math.round((rest - whole) * 1000);
  const base = `${String(minutes).padStart(2, "0")}:${String(whole).padStart(2, "0")}`;
  if (!millis) return base;
  return `${base}.${String(ms).padStart(3, "0")}`;
}

/** Format a byte count as a short human string. */
export function formatMediaBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
