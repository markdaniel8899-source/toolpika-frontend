"use client";

import { useEffect, useState, type DragEvent as ReactDragEvent, type FormEvent as ReactFormEvent, type RefObject } from "react";
import { Clipboard, FileImage, Link2, Upload, UploadCloud } from "lucide-react";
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

/**
 * Shows the file the user actually loaded inside the input stage, so an
 * inspector never becomes a black box. Browsers that cannot render a format
 * (HEIC on most desktops, for example) get a tidy file card instead of a
 * broken image icon; metadata and outputs still work as usual.
 */
export function ImagePreview({
  file,
  alt,
  className = "",
}: {
  file: File;
  alt: string;
  className?: string;
}) {
  const [url, setUrl] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  if (!url || failed) {
    return (
      <div className="tp-image-file-card" aria-label={alt}>
        <FileImage aria-hidden="true" />
        <strong>{file.name}</strong>
        <small>{new Intl.NumberFormat("en", { notation: "compact" }).format(file.size)} B · preview unavailable in this browser</small>
      </div>
    );
  }

  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={url}
      alt={alt}
      className={`max-w-full max-h-full object-contain ${className}`.trim()}
      onError={() => setFailed(true)}
    />
  );
}

/**
 * Drop box used by the earlier image tools. It matches the newer studio input:
 * drag & drop, a local file picker, a pasted URL and clipboard paste, all with
 * one consistent visual treatment.
 */
export function ImageDrop({
  inputRef,
  accept = "image/png,image/jpeg,image/webp,image/svg+xml",
  title,
  hint,
  badge,
  onFile,
  chooseLabel = "Choose image",
  urlLabel = "Paste image URL",
  clipboardLabel = "Paste from clipboard",
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  accept?: string;
  title: string;
  hint?: string;
  badge?: string;
  onFile: (file: File | undefined) => void;
  chooseLabel?: string;
  urlLabel?: string;
  clipboardLabel?: string;
}) {
  const [dragging, setDragging] = useState(false);
  const [url, setUrl] = useState("");
  const [urlBusy, setUrlBusy] = useState(false);
  const [status, setStatus] = useState<{ tone: "error" | "success"; message: string } | null>(null);

  const submitUrl = async (event: ReactFormEvent) => {
    event.preventDefault();
    const value = url.trim();
    if (!value || urlBusy) return;
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      setStatus({ tone: "error", message: "Enter a complete http or https image URL." });
      return;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      setStatus({ tone: "error", message: "Only http and https image URLs are supported." });
      return;
    }
    setUrlBusy(true);
    try {
      const response = await fetch(parsed.href, { mode: "cors", redirect: "follow" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      if (!blob.type.startsWith("image/")) {
        setStatus({ tone: "error", message: "That link did not return an image file." });
        return;
      }
      const name = decodeURIComponent(parsed.pathname.split("/").pop() || "remote-image");
      onFile(new File([blob], name, { type: blob.type }));
      setStatus({ tone: "success", message: "Image loaded from the link." });
      setUrl("");
    } catch {
      setStatus({
        tone: "error",
        message: "That host blocked the request. Download the image and use Choose image instead.",
      });
    } finally {
      setUrlBusy(false);
    }
  };

  const pasteImage = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.read) {
      setStatus({ tone: "error", message: "Press Ctrl+V here to paste an image." });
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((entry) => entry.startsWith("image/"));
        if (!type) continue;
        const blob = await item.getType(type);
        onFile(new File([blob], `clipboard-${Date.now()}.${type.split("/")[1] ?? "png"}`, { type }));
        setStatus({ tone: "success", message: "Image pasted from the clipboard." });
        return;
      }
      setStatus({ tone: "error", message: "No image was found on the clipboard." });
    } catch {
      setStatus({ tone: "error", message: "Clipboard access was blocked. Press Ctrl+V here instead." });
    }
  };

  const dragProps = {
    onDragOver: (event: ReactDragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (event: ReactDragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragging(false);
      onFile(event.dataTransfer.files[0]);
    },
  };

  return (
    <div
      className="tp-image-stage-drop tp-image-stage-drop--actions"
      data-dragging={dragging ? "true" : undefined}
      {...dragProps}
    >
      {badge ? <span className="tp-image-stage-badge">{badge}</span> : null}
      <Upload aria-hidden="true" />
      <strong>{title}</strong>
      {hint ? <small>{hint}</small> : null}

      <div className="tp-studio-drop-actions">
        <button type="button" className="tp-tool-drop-btn" onClick={() => inputRef.current?.click()}>
          <Upload aria-hidden="true" />
          {chooseLabel}
        </button>
        <button type="button" className="tp-tool-drop-btn" onClick={() => void pasteImage()}>
          <Clipboard aria-hidden="true" />
          {clipboardLabel}
        </button>
      </div>

      <form className="tp-studio-drop-url" onSubmit={(event) => void submitUrl(event)}>
        <label className="tp-studio-drop-url-field">
          <Link2 aria-hidden="true" />
          <input
            type="url"
            inputMode="url"
            value={url}
            placeholder={urlLabel}
            aria-label={urlLabel}
            onChange={(event) => setUrl(event.target.value)}
          />
        </label>
        <button type="submit" className="tp-tool-drop-btn" disabled={urlBusy || !url.trim()}>
          <UploadCloud aria-hidden="true" />
          Load
        </button>
      </form>

      {status ? (
        <p className="tp-studio-drop-status" data-tone={status.tone} role="status">
          {status.message}
        </p>
      ) : null}
      <span className="sr-only">{accept}</span>
    </div>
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
