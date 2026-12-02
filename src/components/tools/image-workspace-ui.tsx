"use client";

import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Inline `name • value • value` meta line used under every image stage. */
export function ImageMeta({ parts }: { parts: (string | { name: string })[] }) {
  return (
    <p className="tp-image-meta" aria-live="polite">
      {parts.filter(Boolean).map((part, index) => (
        <span key={index}>
          {index > 0 ? <i aria-hidden="true" /> : null}
          {typeof part === "string" ? (
            part
          ) : (
            <span className="tp-image-name">{part.name}</span>
          )}
        </span>
      ))}
    </p>
  );
}

/** Drag-and-drop file picker matching the image blueprint's quiet drop box. */
export function ImageDrop({
  id,
  accept = "image/png,image/jpeg,image/webp,image/svg+xml",
  chooseLabel,
  hint,
  badge,
  onFile,
  onDragging,
  compact = false,
}: {
  id: string;
  accept?: string;
  chooseLabel: string;
  hint?: string;
  badge?: string;
  onFile: (file: File | undefined) => void;
  onDragging?: (value: boolean) => void;
  compact?: boolean;
}) {
  return (
    <label
      className={compact ? "tp-tool-drop" : "tp-tool-drop"}
      htmlFor={id}
      onDragOver={(event) => {
        event.preventDefault();
        onDragging?.(true);
      }}
      onDragLeave={() => onDragging?.(false)}
      onDrop={(event) => {
        event.preventDefault();
        onDragging?.(false);
        onFile(event.dataTransfer.files[0]);
      }}
    >
      {badge ? <span className="tp-image-stage-badge">{badge}</span> : null}
      <Upload aria-hidden="true" />
      <strong>{chooseLabel}</strong>
      {hint ? <span>{hint}</span> : null}
      <span className="tp-tool-drop-btn">{chooseLabel}</span>
      <input
        id={id}
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(event) => onFile(event.target.files?.[0])}
      />
    </label>
  );
}

/** Small pressable pill used for target sizes, presets and aspect ratios. */
export function ImagePill({
  label,
  active,
  onClick,
  large = false,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  large?: boolean;
}) {
  return (
    <button
      type="button"
      className={`tp-image-pill${large ? " tp-image-pill--lg" : ""}`}
      aria-pressed={active}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

/** Primary full-width action with the blueprint's muted-disabled state. */
export function ImagePrimary({
  children,
  onClick,
  disabled,
  muted,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
  muted?: boolean;
}) {
  return (
    <Button
      type="button"
      className={`tp-full-button${muted ? " tp-image-muted" : ""}`}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </Button>
  );
}
