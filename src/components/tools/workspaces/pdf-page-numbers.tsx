"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolPane } from "../workspace-ui";
import { ColorPopover } from "./image-studio-ui";
import { hexToRgb } from "./image-studio-utils";
import { usePdfErrorMessage, useToolUi } from "./pdf-i18n";
import {
  PdfControlRail,
  PdfDownload,
  PdfDropzone,
  PdfField,
  PdfInput,
  PdfDocumentPreview,
  PdfPills,
  PdfSlider,
  PdfStatus,
  PdfStudioShell,
  usePdfSource,
} from "./pdf-studio-ui";
import { downloadBlob, readFileBytes } from "./pdf-studio-utils";

type Position = "bottom-center" | "bottom-right" | "bottom-left" | "top-right";
type NumberFormat = "simple" | "page-of" | "fraction";
type Status = { tone: "info" | "success" | "error"; message: string };

export default function PdfPageNumbers() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-page-numbers");
  const pdfError = usePdfErrorMessage();

  const controller = usePdfSource();
  const [position, setPosition] = useState<Position>("bottom-center");
  const [format, setFormat] = useState<NumberFormat>("simple");
  const [start, setStart] = useState(1);
  const [fontSize, setFontSize] = useState(11);
  const [color, setColor] = useState("#17181c");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);

  const positionOptions = useMemo(
    () => [
      { value: "bottom-center" as Position, label: ui.t("positionBottomCentre") },
      { value: "bottom-right" as Position, label: ui.t("positionBottomRight") },
      { value: "bottom-left" as Position, label: ui.t("positionBottomLeft") },
      { value: "top-right" as Position, label: ui.t("positionTopRight") },
    ],
    [ui],
  );

  const formatOptions = useMemo(
    () => [
      { value: "simple" as NumberFormat, label: ui.t("formatSimple") },
      { value: "page-of" as NumberFormat, label: ui.t("formatPageOf") },
      { value: "fraction" as NumberFormat, label: ui.t("formatFraction") },
    ],
    [ui],
  );

  const reset = () => {
    controller.clear();
    setPosition("bottom-center");
    setFormat("simple");
    setStart(1);
    setFontSize(11);
    setColor("#17181c");
    setStatus(null);
  };

  /** The text stamped on the page, in the language of the interface. */
  const labelFor = (shape: NumberFormat, number: number, total: number): string => {
    if (shape === "page-of") return ui.t("pageOf", { number, total });
    if (shape === "fraction") return `${number} / ${total}`;
    return String(number);
  };

  const apply = async () => {
    const file = controller.file;
    if (!file) return;
    setBusy(true);
    setStatus(null);
    try {
      const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
      const bytes = await readFileBytes(file);
      const pdfDoc = await PDFDocument.load(bytes.slice());
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const [red, green, blue] = hexToRgb(color);
      const ink = rgb(red / 255, green / 255, blue / 255);
      const pages = pdfDoc.getPages();
      const total = pages.length;
      const margin = 36;

      pages.forEach((page, index) => {
        const number = start + index;
        const label = labelFor(format, number, total);
        const { width, height } = page.getSize();
        const textWidth = font.widthOfTextAtSize(label, fontSize);
        let x = (width - textWidth) / 2;
        let y = margin;

        if (position === "bottom-right") {
          x = Math.max(margin, width - margin - textWidth);
        } else if (position === "bottom-left") {
          x = margin;
        } else if (position === "top-right") {
          x = Math.max(margin, width - margin - textWidth);
          y = Math.max(margin, height - margin - fontSize);
        }

        page.drawText(label, { x, y, size: fontSize, font, color: ink });
      });

      const saved = await pdfDoc.save({ useObjectStreams: true });
      downloadBlob(new Blob([saved.slice()], { type: "application/pdf" }), "numbered.pdf");
      setStatus({ tone: "success", message: ui.t("success") });
    } catch (error) {
      setStatus({ tone: "error", message: pdfError(error) });
    } finally {
      setBusy(false);
    }
  };

  const hasFile = Boolean(controller.file);

  return (
    <PdfStudioShell
      slug="pdf-page-numbers"
      title={t("pdf-page-numbers.title")}
      icon="ListOrdered"
      onSample={() => void controller.loadSample()}
      onReset={reset}
      input={
        <ToolPane id="pdf-page-numbers-input-title" title={ui.t("paneTitle")}>
          <PdfInput controller={controller} />
          <PdfDropzone
            controller={controller}
            title={hasFile ? ui.t("dropTitleReady") : ui.t("dropTitle")}
            hint={hasFile ? ui.t("dropHintReady") : ui.t("dropHint")}
          >
            {hasFile ? (<PdfDocumentPreview file={controller.file} onReplace={() => controller.inputRef.current?.click()} />
            ) : null}
          </PdfDropzone>
          <PdfStatus message={status?.message ?? ""} tone={status?.tone} />
        </ToolPane>
      }
      controls={
        <PdfControlRail
          footer={
            <PdfDownload
              label={ui.t("action")}
              disabled={!hasFile}
              busy={busy}
              onClick={() => void apply()}
            />
          }
        >
          <PdfPills<Position>
            label={ui.t("positionLabel")}
            value={position}
            options={positionOptions}
            onChange={setPosition}
          />
          <PdfPills<NumberFormat>
            label={ui.t("formatLabel")}
            value={format}
            options={formatOptions}
            onChange={setFormat}
          />
          <PdfField label={ui.t("startLabel")} hint={ui.t("startHint")}>
            <input
              type="number"
              min={0}
              max={9999}
              value={start}
              onChange={(event) => {
                const next = Number(event.target.value);
                setStart(Number.isFinite(next) ? Math.min(9999, Math.max(0, next)) : 0);
              }}
            />
          </PdfField>
          <PdfSlider label={ui.t("sizeLabel")} value={fontSize} min={8} max={36} unit=" pt" onChange={setFontSize} />
          <ColorPopover label={ui.t("colorLabel")} value={color} onChange={setColor} />
        </PdfControlRail>
      }
    />
  );
}
