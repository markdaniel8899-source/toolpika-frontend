"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type FormEvent as ReactFormEvent,
  type RefObject,
} from "react";
import {
  Check,
  ChevronDown,
  Clipboard,
  Download,
  Link2,
  Upload,
  UploadCloud,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  MAX_SOURCE_BYTES,
  clamp,
  loadImage,
  readSource,
  sampleFile,
  sampleRasterFile,
  svgDataUrl,
  type StudioOutputFormat,
  type StudioSource,
} from "./image-studio-utils";
import {
  STUDIO_FONT_OPTIONS,
  findStudioFont,
  studioFontCss,
} from "./image-studio-fonts";
import ColorPicker from "./color-picker";

/* -------------------------------------------------------------------------- */
/* Source loading: upload, drag-and-drop, clipboard paste and remote URL       */
/* -------------------------------------------------------------------------- */

export interface StudioSourceOptions {
  id: string;
  sample?: "photo" | "vector" | "icon" | "raster";
  accept?: string;
  maxBytes?: number;
}

export interface StudioStatus {
  tone: "info" | "error" | "success";
  message: string;
}

export function useStudioSource({
  id,
  sample = "photo",
  accept = "image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/avif",
  maxBytes = MAX_SOURCE_BYTES,
}: StudioSourceOptions) {
  const [source, setSource] = useState<StudioSource | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<StudioStatus | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  const loadFile = useCallback(async (file?: File) => {
    if (!file) return;
    if (file.size > maxBytes) {
      setError("That file is too large. Try a smaller image.");
      setBusy(false);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const decoded = await readSource(file);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = decoded.url;
      setSource(decoded);
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "decode_failed";
      setError(reason === "file_too_large" ? "That file is too large. Try an image under 25 MB." : "That file could not be read as an image.");
    } finally {
      setBusy(false);
    }
  }, [maxBytes]);

  const loadSample = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const file = sample === "vector" || sample === "icon"
        ? sampleFile(sample)
        : await sampleRasterFile();
      const decoded = await readSource(file);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = decoded.url;
      setSource(decoded);
    } catch {
      setError("The sample image could not be prepared.");
    } finally {
      setBusy(false);
    }
  }, [sample]);

  /**
   * Fetch a user-supplied image URL and feed it through the exact same
   * decoder as a local file, so every later stage stays identical.
   */
  const loadUrl = useCallback(async (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return false;
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      setStatus({ tone: "error", message: "That does not look like a full image URL." });
      return false;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      setStatus({ tone: "error", message: "Only http and https image URLs are supported." });
      return false;
    }
    setBusy(true);
    setError("");
    setStatus({ tone: "info", message: "Fetching that image…" });
    try {
      const response = await fetch(parsed.href, { mode: "cors", redirect: "follow" });
      if (!response.ok) {
        setStatus({ tone: "error", message: `The server answered ${response.status}. Try another link.` });
        return false;
      }
      const blob = await response.blob();
      if (!blob.type.startsWith("image/")) {
        setStatus({ tone: "error", message: "That link did not return an image file." });
        return false;
      }
      if (blob.size > maxBytes) {
        setStatus({ tone: "error", message: "That image is larger than 25 MB. Pick a smaller one." });
        return false;
      }
      const name = decodeURIComponent(parsed.pathname.split("/").pop() || "remote-image");
      const file = new File([blob], name, { type: blob.type });
      await loadFile(file);
      setStatus({ tone: "success", message: "Image loaded from the link." });
      return true;
    } catch {
      setStatus({
        tone: "error",
        message: "That host blocked the request. Download the image and use Choose image instead.",
      });
      return false;
    } finally {
      setBusy(false);
    }
  }, [loadFile, maxBytes]);

  /** Read an image straight off the system clipboard. */
  const pasteImage = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.read) {
      setStatus({
        tone: "error",
        message: "This browser cannot read the clipboard directly. Press Ctrl+V instead.",
      });
      return false;
    }
    setBusy(true);
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((entry) => entry.startsWith("image/"));
        if (!type) continue;
        const blob = await item.getType(type);
        const file = new File([blob], `clipboard-${Date.now()}.${type.split("/")[1] ?? "png"}`, { type });
        await loadFile(file);
        setStatus({ tone: "success", message: "Image pasted from the clipboard." });
        return true;
      }
      setStatus({ tone: "error", message: "No image was found on the clipboard." });
      return false;
    } catch {
      setStatus({
        tone: "error",
        message: "Clipboard access was blocked. Press Ctrl+V over the preview instead.",
      });
      return false;
    } finally {
      setBusy(false);
    }
  }, [loadFile]);

  const clear = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setSource(null);
    setError("");
    setBusy(false);
    setStatus(null);
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      const items = Array.from(event.clipboardData?.items ?? []);
      const image = items.find((item) => item.type.startsWith("image/"));
      const file = image?.getAsFile();
      if (file) {
        event.preventDefault();
        void loadFile(file);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [loadFile]);

  const dragProps = {
    onDragOver: (event: ReactDragEvent<HTMLElement>) => {
      event.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (event: ReactDragEvent<HTMLElement>) => {
      event.preventDefault();
      setDragging(false);
      void loadFile(event.dataTransfer.files?.[0]);
    },
  };

  return {
    id,
    accept,
    source,
    error,
    busy,
    dragging,
    status,
    inputRef,
    loadFile,
    loadSample,
    loadUrl,
    pasteImage,
    clear,
    dragProps,
  };
}

export type StudioController = ReturnType<typeof useStudioSource>;

/* -------------------------------------------------------------------------- */
/* Stage, drop zone and small controls                                        */
/* -------------------------------------------------------------------------- */

export function StudioInput({ controller }: { controller: StudioController }) {
  const { id, accept, inputRef, loadFile } = controller;
  return (
    <input
      ref={inputRef}
      id={id}
      type="file"
      accept={accept}
      className="sr-only"
      onChange={(event) => void loadFile(event.target.files?.[0])}
    />
  );
}

/**
 * Empty preview state. It is a plain container (never a label) so it can hold
 * three real buttons without every click re-opening the file dialog:
 * choose a local file, paste a remote URL, or paste an image from the system
 * clipboard. A "Try sample" button already lives in the card's top bar.
 */
export function StudioDrop({
  controller,
  title,
  hint,
  badge,
  chooseLabel = "Choose image",
  urlLabel = "Paste image URL",
  clipboardLabel = "Paste from clipboard",
}: {
  controller: StudioController;
  title: string;
  hint: string;
  badge?: string;
  chooseLabel?: string;
  urlLabel?: string;
  clipboardLabel?: string;
}) {
  const [url, setUrl] = useState("");
  const [urlBusy, setUrlBusy] = useState(false);

  const submitUrl = async (event: ReactFormEvent) => {
    event.preventDefault();
    const value = url.trim();
    if (!value || urlBusy) return;
    setUrlBusy(true);
    const loaded = await controller.loadUrl(value);
    setUrlBusy(false);
    if (loaded) setUrl("");
  };

  return (
    <div
      className="tp-image-stage-drop tp-image-stage-drop--actions"
      data-dragging={controller.dragging ? "true" : undefined}
      {...controller.dragProps}
    >
      {badge ? <span className="tp-image-stage-badge">{badge}</span> : null}
      <Upload aria-hidden="true" />
      <strong>{title}</strong>
      <small>{hint}</small>

      <div className="tp-studio-drop-actions">
        <button
          type="button"
          className="tp-tool-drop-btn"
          onClick={() => controller.inputRef.current?.click()}
        >
          <Upload aria-hidden="true" />
          {chooseLabel}
        </button>
        <button
          type="button"
          className="tp-tool-drop-btn"
          disabled={controller.busy}
          onClick={() => void controller.pasteImage()}
        >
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
        <button
          type="submit"
          className="tp-tool-drop-btn"
          disabled={urlBusy || !url.trim()}
        >
          <UploadCloud aria-hidden="true" />
          Load
        </button>
      </form>

      {controller.status ? (
        <p className="tp-studio-drop-status" data-tone={controller.status.tone} role="status">
          {controller.status.message}
        </p>
      ) : null}
    </div>
  );
}

/**
 * The preview stage.
 *
 * The height is locked so the canvas never re-measures its box: a stage that
 * grows with its content makes the preview resize on every state change, which
 * reads as jitter. The media inside keeps its own aspect ratio.
 */
export function StudioStage({
  children,
  className = "",
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={`tp-image-stage h-[380px] sm:h-[420px] w-full flex items-center justify-center overflow-hidden ${className}`}
      style={style}
    >
      {children}
    </div>
  );
}

export function StudioSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  disabled,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="tp-studio-field">
      <div className="tp-studio-field-head">
        <label htmlFor={id}>{label}</label>
        <b>{value}{unit}</b>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        className="w-full accent-[var(--accent-fill)]"
      />
    </div>
  );
}

export function StudioSegments<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="tp-studio-field">
      <span className="tp-tool-label">{label}</span>
      <div className="tp-tool-segment" role="tablist" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * PNG / JPG export picker. JPG is flattened onto white so transparent areas
 * do not turn black, and the chosen format is reused by the download button.
 */
export function StudioFormatToggle({
  value,
  onChange,
}: {
  value: StudioOutputFormat;
  onChange: (value: StudioOutputFormat) => void;
}) {
  return (
    <StudioSegments<StudioOutputFormat>
      label="Export format"
      value={value}
      options={[
        { value: "png", label: "PNG" },
        { value: "jpg", label: "JPG" },
      ]}
      onChange={onChange}
    />
  );
}

export function StudioPills<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="tp-studio-field">
      {label ? <span className="tp-tool-label">{label}</span> : null}
      <div className="tp-image-pills">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className="tp-image-pill"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function StudioNumber({
  label,
  value,
  onChange,
  suffix = "px",
  min = 1,
  max = 100000,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  suffix?: string;
  min?: number;
  max?: number;
}) {
  const id = useId();
  return (
    <label className="tp-studio-number" htmlFor={id}>
      <span>{label}</span>
      <span className="tp-studio-number-wrap">
        <input
          id={id}
          type="number"
          min={min}
          max={max}
          value={value}
          onChange={(event) => onChange(clamp(Number(event.target.value) || min, min, max))}
        />
        {suffix ? <i aria-hidden="true">{suffix}</i> : null}
      </span>
    </label>
  );
}

export function StudioSwitch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <label className="tp-check-row" htmlFor={id}>
      <input
        id={id}
        type="checkbox"
        className="tp-checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="tp-check-label">{label}</span>
    </label>
  );
}

export function StudioDownload({
  label,
  disabled,
  onClick,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      className={`tp-full-button${disabled ? " tp-image-muted" : ""}`}
      disabled={disabled}
      onClick={onClick}
    >
      <Download aria-hidden="true" />
      {label}
    </Button>
  );
}

/* -------------------------------------------------------------------------- */
/* Bounded control rail                                                        */
/* -------------------------------------------------------------------------- */

/**
 * The right-hand control column. The controls scroll inside a bounded rail so
 * a long option list can never grow the card and push the preview canvas out
 * of view, while the primary action stays pinned to the bottom of the rail.
 *
 * The inner padding keeps labels, sliders and swatch rings clear of the rail
 * edge, so nothing is clipped when the rail scrolls.
 */
export function StudioControlRail({
  children,
  footer,
}: {
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="tp-studio-rail flex flex-col lg:max-h-[460px]">
      <div className="tp-studio-rail-scroll overflow-y-auto pl-2 pr-2.5">{children}</div>
      {footer ? (
        <div className="tp-studio-rail-foot mt-auto pt-3 border-t border-border pl-2 pr-2.5">{footer}</div>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Custom font menu                                                            */
/* -------------------------------------------------------------------------- */

/**
 * A hand-built font menu instead of the operating-system select. Every entry
 * is previewed in the face it selects, so the choice is visible before it is
 * used on the canvas.
 */
export function StudioFontMenu({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const current = findStudioFont(value);

  const show = () => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPosition({
      top: Math.min(rect.bottom + 6, window.innerHeight - 330),
      left: Math.max(8, Math.min(rect.left, window.innerWidth - 240)),
    });
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    const reposition = () => setOpen(false);
    document.addEventListener("mousedown", closeOutside);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open]);

  return (
    <div className="tp-studio-field tp-studio-font" ref={rootRef}>
      <span className="tp-tool-label">{label}</span>
      <button
        type="button"
        className="tp-studio-font-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : show())}
      >
        <span style={{ fontFamily: studioFontCss(current), fontWeight: current.weight }}>
          {current.label}
        </span>
        <ChevronDown aria-hidden="true" />
      </button>
      {open ? (
        <div
          className="tp-studio-font-menu rounded-xl border border-border bg-card shadow-lg p-1.5"
          ref={menuRef}
          role="listbox"
          aria-label={label}
          style={{ top: position.top, left: position.left }}
        >
          {STUDIO_FONT_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="option"
              aria-selected={option.id === value}
              className="tp-studio-font-item"
              style={{ fontFamily: studioFontCss(option), fontWeight: option.weight }}
              onClick={() => {
                onChange(option.id);
                setOpen(false);
              }}
            >
              <span>{option.label}</span>
              {option.id === value ? <Check aria-hidden="true" /> : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* The shared colour control - one picker for every tool                       */
/* -------------------------------------------------------------------------- */

/**
 * The colour control used across the studio tools. It is the same unified
 * picker that replaces the operating-system colour dialogs elsewhere in the
 * app: an opaque panel, a true RGB hue track and one compact control row.
 */
export function ColorPopover({
  label,
  value,
  onChange,
  swatches,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  swatches?: string[];
}) {
  return (
    <ColorPicker
      label={label}
      value={value}
      onChange={onChange}
      presets={swatches}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* Layout helpers                                                             */
/* -------------------------------------------------------------------------- */

export function AnchorGrid({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const points = ["tl", "tc", "tr", "ml", "c", "mr", "bl", "bc", "br"];
  return (
    <div className="tp-studio-anchor" role="group" aria-label="Watermark position">
      {points.map((point) => (
        <button
          key={point}
          type="button"
          aria-label={`Anchor ${point}`}
          aria-pressed={value === point}
          onClick={() => onChange(point)}
        />
      ))}
    </div>
  );
}

export type StudioCompareMode = "split" | "edited" | "original";

const COMPARE_MODES: { value: StudioCompareMode; label: string }[] = [
  { value: "split", label: "Split View" },
  { value: "edited", label: "Edited" },
  { value: "original", label: "Original" },
];

/**
 * One preview stage that carries the original and the edited result together.
 * A clean mode switch sits on top and, in Split View, the vertical divider can
 * be dragged directly on the image to wipe between the two versions.
 */
export function StudioCompareStage({
  originalSrc,
  mode,
  onModeChange,
  originalLabel = "Original",
  editedLabel = "Edited",
  children,
  className = "",
}: {
  originalSrc: string;
  mode: StudioCompareMode;
  onModeChange: (mode: StudioCompareMode) => void;
  originalLabel?: string;
  editedLabel?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const [split, setSplit] = useState(50);
  const frameRef = useRef<HTMLDivElement | null>(null);

  const move = (clientX: number) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    setSplit(clamp(((clientX - rect.left) / rect.width) * 100, 0, 100));
  };

  return (
    <div
      className={`tp-studio-compare ${className}`}
      data-mode={mode}
      style={{ ["--split" as string]: `${split}%` }}
    >
      <div className="tp-studio-compare-toggle" role="tablist" aria-label="Preview mode">
        {COMPARE_MODES.map((option) => (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={mode === option.value}
            className="tp-image-pill"
            onClick={() => onModeChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div
        className="tp-studio-compare-frame"
        ref={frameRef}
        onPointerMove={(event) => {
          if (mode === "split" && event.buttons === 1) move(event.clientX);
        }}
      >
        <div className="tp-studio-compare-layers">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="tp-image-base max-w-full max-h-full object-contain" src={originalSrc} alt={originalLabel} />
          <div className="tp-image-over">{children}</div>
          {mode === "split" ? (
            <>
              <span className="tp-image-stage-tag tp-image-stage-tag--left">{editedLabel}</span>
              <span className="tp-image-stage-tag tp-image-stage-tag--right">{originalLabel}</span>
              <span className="tp-image-divider" aria-hidden="true" />
              <button
                type="button"
                className="tp-image-grip"
                aria-label="Drag to compare the original and the edited image"
                onPointerDown={(event) => {
                  event.currentTarget.setPointerCapture(event.pointerId);
                  move(event.clientX);
                }}
                onKeyDown={(event) => {
                  if (event.key === "ArrowLeft") setSplit((value) => clamp(value - 2, 0, 100));
                  if (event.key === "ArrowRight") setSplit((value) => clamp(value + 2, 0, 100));
                }}
              >
                ||
              </button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * Scale a canvas to fit its checkered stage without changing export pixels.
 * The backing store is never touched here: only the CSS size moves.
 *
 * The stage has a locked height, so a re-fit after a state update lands on
 * the same numbers. The style is only written when the size really changed,
 * which keeps the preview from jumping.
 */
export function useFittedCanvas(canvasRef: RefObject<HTMLCanvasElement | null>, signature: string) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const box = canvas.closest(".tp-image-over, .tp-image-stage");
    if (!box) return;
    const margin = box.classList.contains("tp-image-over") ? 0 : 28;
    const fit = () => {
      if (!canvas.width || !canvas.height) return;
      const availableWidth = Math.max(40, box.clientWidth - margin);
      const availableHeight = Math.max(40, box.clientHeight - margin);
      const scale = Math.min(availableWidth / canvas.width, availableHeight / canvas.height);
      const width = `${Math.max(1, Math.round(canvas.width * scale))}px`;
      const height = `${Math.max(1, Math.round(canvas.height * scale))}px`;
      if (canvas.style.width !== width) canvas.style.width = width;
      if (canvas.style.height !== height) canvas.style.height = height;
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    window.addEventListener("resize", fit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [canvasRef, signature]);
}

/** Convenience for SVG tools that need an immediately displayable preview. */
export function svgPreview(markup: string) {
  return svgDataUrl(markup);
}

/** Reusable image element with the lint-safe no-img-element suppression. */
export function StudioImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} className={`max-w-full max-h-full object-contain ${className ?? ""}`.trim()} />
  );
}

export { loadImage };
