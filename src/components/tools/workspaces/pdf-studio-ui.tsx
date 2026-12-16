"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type DragEvent as ReactDragEvent,
  type FormEvent as ReactFormEvent,
  type ReactNode,
} from "react";
import { Check, Clipboard, Download, FileText, Upload, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolPane, ToolShell } from "../workspace-ui";
import { usePdfUi } from "./pdf-i18n";
import {
  MAX_PDF_BYTES,
  createSamplePdf,
  formatBytes,
  formatMaxBytes,
  getPdfPageCount,
  readFileBytes,
  renderAllPdfPages,
  renderPdfThumbnail,
  renderPdfThumbnails,
} from "./pdf-studio-utils";

/* -------------------------------------------------------------------------- */
/* Input controller                                                            */
/* -------------------------------------------------------------------------- */

export interface PdfSourceOptions {
  multiple?: boolean;
  /** Value for the file input's `accept` attribute. */
  accept?: string;
  maxBytes?: number;
  badge?: string;
  /** MIME types the drop zone accepts, in addition to the extension check. */
  allowedMimeTypes?: string[];
  /** Lower-case file extensions the drop zone accepts. */
  allowedExtensions?: string[];
  /** Render the generated PDF sample back into images for image-to-PDF tools. */
  sampleAsImages?: boolean;
  /** Force the file input to allow multiple selections even before files exist. */
  forceMultiple?: boolean;
}

export interface AddFilesResult {
  accepted: number;
  rejected: number;
}

const PDF_MIME_TYPES = ["application/pdf"];
const PDF_EXTENSIONS = [".pdf"];

export function usePdfSource({
  multiple = false,
  forceMultiple = false,
  accept = "application/pdf,.pdf",
  maxBytes = MAX_PDF_BYTES,
  badge = "PDF",
  allowedMimeTypes = PDF_MIME_TYPES,
  allowedExtensions = PDF_EXTENSIONS,
  sampleAsImages = false,
}: PdfSourceOptions = {}) {
  const ui = usePdfUi();
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [status, setStatus] = useState<{ tone: "info" | "error" | "success"; message: string } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // A tool that asks for several files keeps every file it was given, so the
  // merge queue and the image list can grow past one document.
  const accumulate = multiple || forceMultiple;

  const addFiles = useCallback((incoming: File[] | FileList | undefined): AddFilesResult => {
    const list = Array.from(incoming ?? []);
    if (list.length === 0) return { accepted: 0, rejected: 0 };

    const matchesType = (file: File) => {
      const type = (file.type || "").toLowerCase();
      if (allowedMimeTypes.includes(type)) return true;
      // Some browsers report an empty MIME type for a file they do not know.
      const name = file.name.toLowerCase();
      return allowedExtensions.some((extension) => name.endsWith(extension));
    };

    const valid = list.filter((file) => matchesType(file) && file.size <= maxBytes);
    const limit = formatMaxBytes(maxBytes);

    if (valid.length === 0) {
      setError(ui.unsupportedFile(badge, limit));
      return { accepted: 0, rejected: list.length };
    }
    if (valid.length < list.length) {
      setError(ui.someFilesSkipped(badge, limit));
    } else {
      setError("");
    }
    setFiles((current) => (accumulate ? [...current, ...valid] : valid));
    setStatus(null);
    return { accepted: valid.length, rejected: list.length - valid.length };
  }, [accumulate, allowedExtensions, allowedMimeTypes, badge, maxBytes, ui]);

  const loadSample = useCallback(async () => {
    setBusy(true);
    setError("");
    setStatus({ tone: "info", message: ui.generatingSample });
    try {
      if (sampleAsImages) {
        const bytes = await createSamplePdf();
        const rendered = await renderAllPdfPages(bytes, 4, 1.5, "image/jpeg", 0.92);
        const images = await Promise.all(rendered.map(async (page) => {
          const array = new Uint8Array(await page.blob.arrayBuffer());
          URL.revokeObjectURL(page.url);
          return new File([array], `sample-page-${page.page}.jpg`, { type: "image/jpeg" });
        }));
        setFiles(images);
      } else {
        const bytes = await createSamplePdf();
        setFiles([new File([bytes.slice()], "toolpika-sample.pdf", { type: "application/pdf" })]);
      }
      setStatus({ tone: "success", message: ui.sampleLoaded });
    } catch {
      setError(ui.sampleFailed);
    } finally {
      setBusy(false);
    }
  }, [sampleAsImages, ui]);

  const loadUrl = useCallback(async (rawUrl: string) => {
    const value = rawUrl.trim();
    if (!value) return false;
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      setStatus({ tone: "error", message: ui.invalidUrl });
      return false;
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      setStatus({ tone: "error", message: ui.unsupportedUrl });
      return false;
    }
    setBusy(true);
    setStatus({ tone: "info", message: ui.fetchingFile });
    try {
      const response = await fetch(parsed.href, { mode: "cors", redirect: "follow" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      if (blob.size > maxBytes) {
        setStatus({ tone: "error", message: ui.remoteTooLarge(formatMaxBytes(maxBytes)) });
        return false;
      }
      const name = decodeURIComponent(parsed.pathname.split("/").pop() || "remote-file");
      const file = new File([blob], name, { type: blob.type });
      // The remote name rarely ends in the right extension, so the type check
      // has to look at the response headers as well.
      const typeMatches = allowedMimeTypes.includes((blob.type || "").toLowerCase());
      if (!typeMatches && !/\.(jpe?g|png|webp|pdf)$/iu.test(name)) {
        setStatus({ tone: "error", message: ui.unsupportedRemoteFile(badge) });
        return false;
      }
      const result = addFiles([file]);
      if (result.accepted === 0) {
        setStatus({ tone: "error", message: ui.unsupportedRemoteFile(badge) });
        return false;
      }
      setStatus({ tone: "success", message: ui.fileLoadedFromLink });
      return true;
    } catch {
      setStatus({ tone: "error", message: ui.urlBlocked });
      return false;
    } finally {
      setBusy(false);
    }
  }, [addFiles, allowedMimeTypes, badge, maxBytes, ui]);

  const pasteFromClipboard = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.read) {
      setStatus({ tone: "error", message: ui.clipboardBlocked });
      return false;
    }
    setBusy(true);
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        // Only the formats this tool accepts are tried, so a pasted GIF never
        // reaches a PDF converter that cannot embed it.
        const type = item.types.find((entry) => allowedMimeTypes.includes(entry));
        if (!type) continue;
        const blob = await item.getType(type);
        const extension = type === "application/pdf" ? "pdf" : type.split("/")[1] ?? "png";
        const result = addFiles([new File([blob], `clipboard-${Date.now()}.${extension}`, { type })]);
        if (result.accepted === 0) continue;
        setStatus({ tone: "success", message: ui.clipboardPasted });
        return true;
      }
      setStatus({ tone: "error", message: ui.clipboardEmpty });
      return false;
    } catch {
      setStatus({ tone: "error", message: ui.clipboardBlocked });
      return false;
    } finally {
      setBusy(false);
    }
  }, [addFiles, allowedMimeTypes, ui]);

  const clear = useCallback(() => {
    setFiles([]);
    setError("");
    setBusy(false);
    setStatus(null);
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      const items = Array.from(event.clipboardData?.items ?? []);
      const file = items
        .map((item) => item.getAsFile())
        .find((candidate) => {
          if (!candidate) return false;
          if (allowedMimeTypes.includes(candidate.type)) return true;
          // Some browsers report an empty MIME type for a file they do not know.
          const name = candidate.name.toLowerCase();
          return allowedExtensions.some((extension) => name.endsWith(extension));
        });
      if (file) {
        event.preventDefault();
        addFiles([file]);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [addFiles, allowedExtensions, allowedMimeTypes]);

  const dragProps = {
    onDragOver: (event: ReactDragEvent<HTMLElement>) => {
      event.preventDefault();
      setDragging(true);
    },
    onDragLeave: () => setDragging(false),
    onDrop: (event: ReactDragEvent<HTMLElement>) => {
      event.preventDefault();
      setDragging(false);
      addFiles(event.dataTransfer.files);
    },
  };

  return {
    files,
    file: files[0] ?? null,
    error,
    busy,
    dragging,
    status,
    inputRef,
    accept,
    badge,
    forceMultiple,
    maxLabel: formatMaxBytes(maxBytes),
    addFiles,
    loadSample,
    loadUrl,
    pasteFromClipboard,
    clear,
    dragProps,
  };
}

export type PdfSourceController = ReturnType<typeof usePdfSource>;

/**
 * A calm 0–100 progress strip shown while pages are being read or rendered.
 * It replaces the abrupt jump from an empty pane to a finished preview.
 */
export function PdfLoadingBar({
  progress,
  label,
}: {
  progress: number;
  label?: string;
}) {
  const value = Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <div className="tp-pdf-loading" role="status" aria-live="polite">
      <div className="tp-pdf-loading-head">
        <span>{label ?? "Preparing pages"}</span>
        <span>{value}%</span>
      </div>
      <div className="tp-pdf-loading-track">
        <span style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Layout primitives                                                           */
/* -------------------------------------------------------------------------- */

export function PdfStudioShell({
  slug,
  title,
  icon,
  onSample,
  onReset,
  input,
  controls,
  bodyClassName = "tp-pdf-body",
  ribbonNote,
  notice,
  noticeTone = "warning",
}: {
  slug: string;
  title: string;
  icon: string;
  onSample: () => void;
  onReset: () => void;
  input: ReactNode;
  controls: ReactNode;
  bodyClassName?: string;
  ribbonNote?: string;
  notice?: string;
  noticeTone?: "warning" | "danger";
}) {
  const ui = usePdfUi();
  return (
    <ToolShell
      slug={slug}
      title={title}
      icon={icon}
      sampleLabel={ui.trySample}
      resetLabel={ui.clear}
      onSample={onSample}
      onReset={onReset}
      bodyClassName={bodyClassName}
      ribbonNote={ribbonNote ?? ui.privacyRibbon}
      notice={notice}
      noticeTone={noticeTone}
      input={input}
      result={
        <ToolPane id={`${slug}-controls-title`} title="">
          {controls}
        </ToolPane>
      }
    />
  );
}

/**
 * The right-hand rail: a bounded scroll area and a pinned primary action.
 * It deliberately has no "Options" heading.
 *
 * The inner padding keeps labels, sliders and swatch rings clear of the rail
 * edge, so nothing is clipped when the rail scrolls.
 */
export function PdfControlRail({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="tp-pdf-rail flex flex-col lg:max-h-[520px]">
      <div className="tp-pdf-rail-scroll overflow-y-auto px-3">{children}</div>
      {footer ? (
        <div className="tp-pdf-rail-foot mt-auto px-3">{footer}</div>
      ) : null}
    </div>
  );
}

/**
 * The file drop area.
 *
 * The height is locked so the workspace never re-measures its box: a stage
 * that grows with its content makes the preview resize on every state change,
 * which reads as jitter.
 */
export function PdfDropzone({
  controller,
  title,
  hint,
  maxLabel,
  chooseLabel,
  urlLabel,
  clipboardLabel,
  children,
}: {
  controller: PdfSourceController;
  title?: string;
  hint?: string;
  maxLabel?: string;
  chooseLabel?: string;
  urlLabel?: string;
  clipboardLabel?: string;
  children?: ReactNode;
}) {
  const ui = usePdfUi();
  const [url, setUrl] = useState("");
  const [urlBusy, setUrlBusy] = useState(false);

  const submitUrl = async (event: ReactFormEvent) => {
    event.preventDefault();
    if (!url.trim() || urlBusy) return;
    setUrlBusy(true);
    const loaded = await controller.loadUrl(url);
    setUrlBusy(false);
    if (loaded) {
      setUrl("");
    }
  };

  const resolvedChoose = chooseLabel ?? (controller.forceMultiple ? ui.chooseFiles : ui.chooseFile);

  return (
    <div
      className="tp-pdf-dropzone h-[360px] sm:h-[400px]"
      data-dragging={controller.dragging ? "true" : undefined}
      {...controller.dragProps}
    >
      <div className="tp-pdf-drop-badges">
        <span>{controller.badge}</span>
        <span>{maxLabel ?? controller.maxLabel}</span>
        <span>{ui.localProcessing}</span>
      </div>

      <div className="tp-pdf-drop-center">
        <span className="tp-pdf-drop-icon" aria-hidden="true"><FileText /></span>
        <strong>{title ?? ui.dropTitle}</strong>
        <small>{hint ?? ui.dropHint}</small>

        <div className="tp-pdf-drop-actions">
          <button
            type="button"
            className="inline-flex items-center justify-center gap-2"
            onClick={() => controller.inputRef.current?.click()}
          >
            <Upload className="text-white" aria-hidden="true" />
            {resolvedChoose}
          </button>
          <button type="button" disabled={controller.busy} onClick={() => void controller.pasteFromClipboard()}>
            <Clipboard aria-hidden="true" />
            {clipboardLabel ?? ui.pasteFromClipboard}
          </button>
        </div>

        <form className="tp-pdf-url-form" onSubmit={(event) => void submitUrl(event)}>
          <label>
            <span className="sr-only">{urlLabel ?? ui.pasteFileUrl}</span>
            <input
              type="url"
              inputMode="url"
              value={url}
              placeholder={urlLabel ?? ui.pasteFileUrl}
              onChange={(event) => setUrl(event.target.value)}
            />
          </label>
          <button type="submit" disabled={urlBusy || !url.trim()}>
            <UploadCloud aria-hidden="true" />
            {ui.load}
          </button>
        </form>
      </div>

      {controller.error ? (
        <p className="tp-pdf-status" data-tone="error" role="alert">{controller.error}</p>
      ) : controller.status ? (
        <p className="tp-pdf-status" data-tone={controller.status.tone} role="status" aria-live="polite">
          {controller.status.message}
        </p>
      ) : null}
      {children}
    </div>
  );
}

export function PdfInput({ controller }: { controller: PdfSourceController }) {
  const { accept, addFiles, forceMultiple, files, inputRef } = controller;
  const id = useId();
  return (
    <input
      ref={inputRef}
      id={id}
      type="file"
      accept={accept}
      multiple={Boolean(forceMultiple) || files.length > 1 || accept.includes("image/")}
      className="sr-only"
      onChange={(event) => {
        addFiles(event.target.files ?? undefined);
        // Reset the control so picking the same file again still fires a change.
        event.target.value = "";
      }}
    />
  );
}

export function PdfField({
  label,
  htmlFor,
  children,
  hint,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div className="tp-pdf-field">
      {htmlFor ? (
        <label className="tp-tool-label" htmlFor={htmlFor}>{label}</label>
      ) : (
        <span className="tp-tool-label">{label}</span>
      )}
      {children}
      {hint ? <p className="tp-pdf-hint">{hint}</p> : null}
    </div>
  );
}

/** Segmented control with arrow-key navigation between the options. */
export function PdfSegments<T extends string>({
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
    <div className="tp-pdf-field">
      {label ? <span className="tp-tool-label">{label}</span> : null}
      <div className="tp-pdf-segments" role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            className="tp-pdf-segment"
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PdfPills<T extends string>({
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
    <div className="tp-pdf-field">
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

export function PdfSlider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="tp-pdf-field">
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
        className="tp-pdf-range"
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

export function PdfSwitch({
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

export function PdfDownload({
  label,
  disabled,
  busy,
  onClick,
}: {
  label: string;
  disabled?: boolean;
  busy?: boolean;
  onClick: () => void;
}) {
  const ui = usePdfUi();
  return (
    <Button type="button" className="tp-full-button tp-pdf-download" disabled={disabled || busy} onClick={onClick}>
      {busy ? (
        <span className="tp-pdf-spinner" aria-hidden="true" />
      ) : (
        <Download aria-hidden="true" />
      )}
      {busy ? ui.working : label}
    </Button>
  );
}

export function PdfSecondary({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" className="tp-pdf-secondary" onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

export function PdfStatus({ message, tone = "info" }: { message: string; tone?: "info" | "success" | "error" }) {
  if (!message) return null;
  return (
    <p className="tp-pdf-status" data-tone={tone} role="status" aria-live="polite">
      {tone === "success" ? <Check aria-hidden="true" /> : null}
      {message}
    </p>
  );
}

/** Compact information strip shown under a loaded document. */
export function PdfMeta({ parts }: { parts: (string | null | undefined)[] }) {
  const visible = parts.filter((part): part is string => Boolean(part));
  if (visible.length === 0) return null;
  return (
    <p className="tp-pdf-meta" aria-live="polite">
      {visible.map((part, index) => (
        <span key={`${part}-${index}`}>
          {index > 0 ? <i aria-hidden="true" /> : null}
          {part}
        </span>
      ))}
    </p>
  );
}

/**
 * First-page thumbnail for tools whose output does not change the page pixels
 * (protect, metadata, watermark, page numbers, unlock). Renders locally and
 * stays empty until a document is loaded.
 */
/** Animated page placeholders shown while thumbnails are rendered. */
export function PdfThumbnailSkeleton({ count = 6 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="aspect-[3/4] animate-pulse rounded-lg bg-neutral-200/70 dark:bg-neutral-700/60"
          aria-hidden="true"
        />
      ))}
    </>
  );
}

export function PdfFirstPagePreview({ file }: { file: File | Blob | null }) {
  const [state, setState] = useState<{ file: File | Blob | null; thumb: string | null }>({
    file: null,
    thumb: null,
  });

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    void (async () => {
      try {
        const bytes = await readFileBytes(file);
        const image = await renderPdfThumbnail(bytes, 1, 168);
        if (!cancelled) setState({ file, thumb: image });
      } catch {
        if (!cancelled) setState({ file, thumb: null });
      }
    })();
    return () => { cancelled = true; };
  }, [file]);

  const thumb = state.file === file ? state.thumb : null;
  if (!file) return null;
  if (!thumb) {
    return (
      <div className="tp-pdf-first-preview" aria-busy="true">
        <div className="aspect-[3/4] w-32 animate-pulse rounded-lg bg-neutral-200/70 dark:bg-neutral-700/60" />
      </div>
    );
  }
  return (
    <div className="tp-pdf-first-preview">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={thumb} alt="" />
    </div>
  );
}

/**
 * Loaded-state document header plus a lightweight grid of the first six
 * pages. Rendering is capped at low scale so 50+ page PDFs never freeze the
 * browser; the remaining pages are shown as a count card.
 */
export function PdfDocumentPreview({
  file,
  pageCount,
  onReplace,
  max = 6,
  ready = false,
  children,
}: {
  file: File | Blob | null;
  pageCount?: number;
  onReplace?: () => void;
  max?: number;
  ready?: boolean;
  children?: ReactNode;
}) {
  const chrome = usePdfUi();
  const [state, setState] = useState<{
    file: File | Blob | null;
    count: number;
    thumbs: string[];
  }>({ file: null, count: 0, thumbs: [] });

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    void (async () => {
      try {
        const bytes = await readFileBytes(file);
        const count = await getPdfPageCount(bytes);
        const thumbs = await renderPdfThumbnails(bytes, Math.min(count, max), 140);
        if (!cancelled) setState({ file, count, thumbs });
      } catch {
        if (!cancelled) setState({ file, count: pageCount ?? 0, thumbs: [] });
      }
    })();
    return () => { cancelled = true; };
  }, [file, max, pageCount]);

  if (!file) return null;
  const current = state.file === file ? state : null;
  const count = current?.count ?? pageCount ?? 0;
  const thumbs = current?.thumbs ?? [];
  const more = Math.max(0, count - thumbs.length);
  const name = file instanceof File ? file.name : "document.pdf";

  return (
    <div className="tp-pdf-doc-preview">
      <div className="tp-pdf-doc-head">
        <span className="tp-pdf-doc-icon" aria-hidden="true"><FileText /></span>
        <span className="tp-pdf-doc-copy">
          <strong>{name}</strong>
          <span>{chrome.pages(count)} · {formatBytes(file.size)}</span>
        </span>
        {onReplace ? (
          <button type="button" className="tp-pdf-doc-replace" onClick={onReplace}>
            {chrome.replaceFile}
          </button>
        ) : null}
      </div>

      {!current ? (
        <div className="tp-pdf-thumb-grid" aria-busy="true">
          <PdfThumbnailSkeleton count={Math.min(6, Math.max(1, pageCount ?? 4))} />
        </div>
      ) : null}

      {thumbs.length > 0 ? (
        <div className="tp-pdf-thumb-grid">
          {thumbs.map((src, index) => (
            <div className="tp-pdf-thumb" key={index}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={chrome.pageLabel(index + 1)} />
              <span>{chrome.pageLabel(index + 1)}</span>
            </div>
          ))}
          {more > 0 ? (
            <div className="tp-pdf-thumb is-more">
              <strong>+{more}</strong>
              <span>{chrome.morePages(more)}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {ready ? <span className="tp-pdf-ready-badge">{chrome.documentReady}</span> : null}
      {children}
    </div>
  );
}
