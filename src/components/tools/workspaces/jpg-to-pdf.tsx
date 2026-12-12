"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { ToolPane } from "../workspace-ui";
import { usePdfUi, useToolUi } from "./pdf-i18n";
import {
  PdfControlRail,
  PdfDownload,
  PdfDropzone,
  PdfInput,
  PdfMeta,
  PdfSegments,
  PdfStatus,
  PdfStudioShell,
  usePdfSource,
} from "./pdf-studio-ui";
import { downloadBlob, formatBytes } from "./pdf-studio-utils";

type PageSize = "a4" | "letter" | "fit";
type Orientation = "portrait" | "landscape";
type Margin = "none" | "small" | "wide";

interface ImageItem {
  id: string;
  file: File;
  url: string;
  width: number;
  height: number;
}

type Notice = { tone: "info" | "success" | "error"; message: string };

const MARGIN_POINTS: Record<Margin, number> = { none: 0, small: 18, wide: 36 };
const MAX_FIT_POINTS = 1440;

/** The three formats this tool can embed, so nothing else reaches pdf-lib. */
const IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Image could not be decoded."));
    image.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Canvas encoding failed."))),
      "image/jpeg",
      0.92,
    );
  });
}

/** WebP is not supported by pdf-lib, so flatten it to a JPEG on a canvas. */
async function embedInput(item: ImageItem): Promise<{ bytes: Uint8Array; kind: "jpg" | "png" }> {
  const name = item.file.name.toLowerCase();
  const raw = new Uint8Array(await item.file.arrayBuffer());
  if (item.file.type === "image/png" || name.endsWith(".png")) return { bytes: raw, kind: "png" };
  if (item.file.type === "image/webp" || name.endsWith(".webp")) {
    const image = await loadImage(item.url);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, image.naturalWidth);
    canvas.height = Math.max(1, image.naturalHeight);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable in this browser.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await canvasToBlob(canvas);
    return { bytes: new Uint8Array(await blob.arrayBuffer()), kind: "jpg" };
  }
  return { bytes: raw, kind: "jpg" };
}

export default function JpgToPdf() {
  const t = useTranslations("tools");
  const ui = useToolUi("jpg-to-pdf");
  const chrome = usePdfUi();

  const controller = usePdfSource({
    forceMultiple: true,
    accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    badge: "JPG / PNG / WebP",
    allowedMimeTypes: IMAGE_MIME_TYPES,
    allowedExtensions: IMAGE_EXTENSIONS,
    sampleAsImages: true,
  });

  const [items, setItems] = useState<ImageItem[]>([]);
  const [pageSize, setPageSize] = useState<PageSize>("a4");
  const [orientation, setOrientation] = useState<Orientation>("portrait");
  const [marginMode, setMarginMode] = useState<Margin>("none");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const counterRef = useRef(0);
  const idsRef = useRef(new WeakMap<File, string>());
  const orderRef = useRef<string[]>([]);

  const sizeOptions = useMemo(
    () => [
      { value: "a4" as PageSize, label: ui.t("sizeA4") },
      { value: "letter" as PageSize, label: ui.t("sizeLetter") },
      { value: "fit" as PageSize, label: ui.t("sizeFit") },
    ],
    [ui],
  );

  const orientationOptions = useMemo(
    () => [
      { value: "portrait" as Orientation, label: ui.t("orientationPortrait") },
      { value: "landscape" as Orientation, label: ui.t("orientationLandscape") },
    ],
    [ui],
  );

  const marginOptions = useMemo(
    () => [
      { value: "none" as Margin, label: ui.t("marginNone") },
      { value: "small" as Margin, label: ui.t("marginSmall") },
      { value: "wide" as Margin, label: ui.t("marginWide") },
    ],
    [ui],
  );

  const idFor = useCallback((file: File) => {
    let id = idsRef.current.get(file);
    if (!id) {
      counterRef.current += 1;
      id = `img-${counterRef.current}`;
      idsRef.current.set(file, id);
    }
    return id;
  }, []);

  useEffect(() => {
    let cancelled = false;
    const created: string[] = [];
    const next: ImageItem[] = [];

    const build = async () => {
      for (const file of controller.files) {
        const url = URL.createObjectURL(file);
        created.push(url);
        try {
          const image = await loadImage(url);
          next.push({
            id: idFor(file),
            file,
            url,
            width: Math.max(1, image.naturalWidth),
            height: Math.max(1, image.naturalHeight),
          });
        } catch {
          // Ignore images the browser cannot decode.
        }
      }
      if (cancelled) return;
      const order = orderRef.current;
      next.sort((a, b) => {
        const left = order.indexOf(a.id);
        const right = order.indexOf(b.id);
        return (left < 0 ? Number.MAX_SAFE_INTEGER : left) - (right < 0 ? Number.MAX_SAFE_INTEGER : right);
      });
      orderRef.current = next.map((item) => item.id);
      setItems(next);
    };

    void build();
    return () => {
      cancelled = true;
      created.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [controller.files, idFor]);

  const move = useCallback((index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    orderRef.current = next.map((item) => item.id);
    setItems(next);
  }, [items]);

  const remove = useCallback((index: number) => {
    const kept = items.filter((_, position) => position !== index);
    orderRef.current = kept.map((item) => item.id);
    setItems(kept);
    const files = kept.map((item) => item.file);
    controller.clear();
    if (files.length > 0) controller.addFiles(files);
  }, [items, controller]);

  const handleDownload = async () => {
    if (items.length === 0 || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const { PDFDocument } = await import("pdf-lib");
      const doc = await PDFDocument.create();
      const margin = MARGIN_POINTS[marginMode];

      for (const item of items) {
        const embedded = await embedInput(item);
        const image = embedded.kind === "png"
          ? await doc.embedPng(embedded.bytes)
          : await doc.embedJpg(embedded.bytes);

        let pageWidth = 0;
        let pageHeight = 0;
        let drawWidth = 0;
        let drawHeight = 0;

        if (pageSize === "fit") {
          let width = Math.max(1, item.width);
          let height = Math.max(1, item.height);
          if ((orientation === "landscape") !== (width >= height)) [width, height] = [height, width];
          const factor = Math.min(1, MAX_FIT_POINTS / Math.max(width, height));
          pageWidth = Math.max(1, Math.round(width * factor));
          pageHeight = Math.max(1, Math.round(height * factor));
          drawWidth = pageWidth;
          drawHeight = pageHeight;
        } else {
          const base: [number, number] = pageSize === "a4" ? [595.28, 841.89] : [612, 792];
          [pageWidth, pageHeight] = orientation === "landscape" ? [base[1], base[0]] : base;
          const availableWidth = Math.max(1, pageWidth - margin * 2);
          const availableHeight = Math.max(1, pageHeight - margin * 2);
          const scale = Math.min(
            availableWidth / Math.max(1, item.width),
            availableHeight / Math.max(1, item.height),
          );
          drawWidth = item.width * scale;
          drawHeight = item.height * scale;
        }

        const page = doc.addPage([pageWidth, pageHeight]);
        page.drawImage(image, {
          x: (pageWidth - drawWidth) / 2,
          y: (pageHeight - drawHeight) / 2,
          width: drawWidth,
          height: drawHeight,
        });
      }

      const bytes = await doc.save({ useObjectStreams: true });
      downloadBlob(new Blob([bytes.slice()], { type: "application/pdf" }), "images.pdf");
      setNotice({
        tone: "success",
        message: ui.t("success", { count: items.length }),
      });
    } catch {
      setNotice({ tone: "error", message: ui.t("error") });
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setItems([]);
    setPageSize("a4");
    setOrientation("portrait");
    setMarginMode("none");
    setNotice(null);
    setBusy(false);
    orderRef.current = [];
    controller.clear();
  };

  const totalBytes = items.reduce((sum, item) => sum + item.file.size, 0);
  const sizeLabel = pageSize === "fit" ? ui.t("sizeFit") : pageSize === "a4" ? ui.t("sizeA4") : ui.t("sizeLetter");

  return (
    <PdfStudioShell
      slug="jpg-to-pdf"
      title={t("jpg-to-pdf.title")}
      icon="FileImage"
      onSample={() => void controller.loadSample()}
      onReset={reset}
      input={
        <ToolPane id="jpg-to-pdf-input-title" title={ui.t("paneTitle")}>
          <PdfInput controller={controller} />
          {items.length === 0 ? (
            <PdfDropzone
              controller={controller}
              title={ui.t("dropTitle")}
              hint={ui.t("dropHint")}
              chooseLabel={ui.t("chooseImages")}
            />
          ) : (
            <>
              <PdfMeta parts={[
                chrome.images(items.length),
                ui.t("totalLabel", { size: formatBytes(totalBytes) }),
                sizeLabel,
              ]} />
              <div className="tp-pdf-file-list">
                {items.map((item, index) => (
                  <div className="tp-pdf-file-row" key={item.id}>
                    <span>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.url}
                        alt=""
                        style={{ width: 28, height: 28, objectFit: "cover", borderRadius: 6 }}
                      />
                    </span>
                    <div className="tp-pdf-file-copy">
                      <b>{ui.t("pageName", { page: index + 1, name: item.file.name })}</b>
                      <small>{`${formatBytes(item.file.size)} · ${item.width} × ${item.height} px`}</small>
                    </div>
                    <div className="tp-pdf-file-actions">
                      <button
                        type="button"
                        title={chrome.moveUp(item.file.name)}
                        aria-label={chrome.moveUp(item.file.name)}
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                      >
                        <ArrowUp style={{ width: 13, height: 13 }} />
                      </button>
                      <button
                        type="button"
                        title={chrome.moveDown(item.file.name)}
                        aria-label={chrome.moveDown(item.file.name)}
                        disabled={index === items.length - 1}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowDown style={{ width: 13, height: 13 }} />
                      </button>
                      <button
                        type="button"
                        title={chrome.removeFile(item.file.name)}
                        aria-label={chrome.removeFile(item.file.name)}
                        onClick={() => remove(index)}
                      >
                        <Trash2 style={{ width: 13, height: 13 }} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="tp-image-pills" style={{ marginTop: 10 }}>
                <button
                  type="button"
                  className="tp-image-pill"
                  onClick={() => controller.inputRef.current?.click()}
                >
                  {ui.t("addMore")}
                </button>
              </div>
            </>
          )}
        </ToolPane>
      }
      controls={
        <PdfControlRail
          footer={
            <PdfDownload
              label={ui.t("action")}
              disabled={items.length === 0}
              busy={busy}
              onClick={() => void handleDownload()}
            />
          }
        >
          <PdfSegments label={ui.t("sizeLabel")} value={pageSize} options={sizeOptions} onChange={setPageSize} />
          <PdfSegments
            label={ui.t("orientationLabel")}
            value={orientation}
            options={orientationOptions}
            onChange={setOrientation}
          />
          <PdfSegments label={ui.t("marginLabel")} value={marginMode} options={marginOptions} onChange={setMarginMode} />
          <p className="tp-pdf-inline-note">
            {pageSize === "fit" ? ui.t("noteFit") : ui.t("noteFixed")}
          </p>
          <PdfStatus message={notice?.message ?? ""} tone={notice?.tone ?? "info"} />
        </PdfControlRail>
      }
    />
  );
}
