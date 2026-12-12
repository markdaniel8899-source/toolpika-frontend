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
  PdfSegments,
  PdfSlider,
  PdfStatus,
  PdfStudioShell,
  PdfSwitch,
  usePdfSource,
} from "./pdf-studio-ui";
import { downloadBlob, readFileBytes } from "./pdf-studio-utils";

type FontStyle = "Helvetica" | "HelveticaBold" | "TimesRoman" | "Courier";
type PageRange = "all" | "odd" | "even";
type Status = { tone: "info" | "success" | "error"; message: string };

const ANCHOR_VALUES = ["tl", "tc", "tr", "ml", "mc", "mr", "bl", "bc", "br"] as const;
type Anchor = (typeof ANCHOR_VALUES)[number];

export default function PdfWatermark() {
  const t = useTranslations("tools");
  const ui = useToolUi("pdf-watermark");
  const pdfError = usePdfErrorMessage();

  const controller = usePdfSource();
  const [text, setText] = useState("CONFIDENTIAL");
  const [font, setFont] = useState<FontStyle>("HelveticaBold");
  const [color, setColor] = useState("#5b4bff");
  const [size, setSize] = useState(36);
  const [opacity, setOpacity] = useState(35);
  const [anchor, setAnchor] = useState<Anchor>("br");
  const [tiled, setTiled] = useState(false);
  const [pageRange, setPageRange] = useState<PageRange>("all");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);

  const fontOptions = useMemo(
    () => [
      { value: "Helvetica" as FontStyle, label: ui.t("fontHelvetica") },
      { value: "HelveticaBold" as FontStyle, label: ui.t("fontHelveticaBold") },
      { value: "TimesRoman" as FontStyle, label: ui.t("fontTimes") },
      { value: "Courier" as FontStyle, label: ui.t("fontCourier") },
    ],
    [ui],
  );

  const rangeOptions = useMemo(
    () => [
      { value: "all" as PageRange, label: ui.t("rangeAll") },
      { value: "odd" as PageRange, label: ui.t("rangeOdd") },
      { value: "even" as PageRange, label: ui.t("rangeEven") },
    ],
    [ui],
  );

  const anchorLabels: Record<Anchor, string> = {
    tl: ui.t("anchorTopLeft"),
    tc: ui.t("anchorTopCentre"),
    tr: ui.t("anchorTopRight"),
    ml: ui.t("anchorMiddleLeft"),
    mc: ui.t("anchorCentre"),
    mr: ui.t("anchorMiddleRight"),
    bl: ui.t("anchorBottomLeft"),
    bc: ui.t("anchorBottomCentre"),
    br: ui.t("anchorBottomRight"),
  };

  const reset = () => {
    controller.clear();
    setText("CONFIDENTIAL");
    setFont("HelveticaBold");
    setColor("#5b4bff");
    setSize(36);
    setOpacity(35);
    setAnchor("br");
    setTiled(false);
    setPageRange("all");
    setStatus(null);
  };

  const apply = async () => {
    const file = controller.file;
    if (!file) return;
    const mark = text.trim();
    if (!mark) {
      setStatus({ tone: "error", message: ui.t("errorEmpty") });
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      const { PDFDocument, StandardFonts, rgb, degrees } = await import("pdf-lib");
      const bytes = await readFileBytes(file);
      const pdfDoc = await PDFDocument.load(bytes.slice());
      const fontKey =
        font === "Helvetica"
          ? StandardFonts.Helvetica
          : font === "HelveticaBold"
            ? StandardFonts.HelveticaBold
            : font === "TimesRoman"
              ? StandardFonts.TimesRoman
              : StandardFonts.Courier;
      const embedded = await pdfDoc.embedFont(fontKey);
      const [red, green, blue] = hexToRgb(color);
      const ink = rgb(red / 255, green / 255, blue / 255);
      const alpha = opacity / 100;
      const textWidth = embedded.widthOfTextAtSize(mark, size);
      const rotation = degrees(45);

      pdfDoc.getPages().forEach((page, index) => {
        const pageNumber = index + 1;
        if (pageRange === "odd" && pageNumber % 2 === 0) return;
        if (pageRange === "even" && pageNumber % 2 === 1) return;
        const { width, height } = page.getSize();

        if (tiled) {
          const stepX = Math.max(textWidth * 1.6, width * 0.33);
          const stepY = Math.max(size * 4.5, height * 0.16);
          for (let y = -height * 0.3; y < height * 1.2; y += stepY) {
            for (let x = -width * 0.4; x < width * 1.2; x += stepX) {
              page.drawText(mark, {
                x, y, size, font: embedded, color: ink, opacity: alpha, rotate: rotation,
              });
            }
          }
          return;
        }

        const column = anchor[1] === "l" ? 0 : anchor[1] === "r" ? 1 : 0.5;
        const row = anchor[0] === "t" ? 1 : anchor[0] === "b" ? 0 : 0.5;
        const margin = 36;
        const x =
          column === 0
            ? margin
            : column === 1
              ? Math.max(margin, width - margin - textWidth)
              : (width - textWidth) / 2;
        const y =
          row === 1
            ? Math.max(margin, height - margin - size)
            : row === 0
              ? margin
              : (height - size) / 2;
        page.drawText(mark, { x, y, size, font: embedded, color: ink, opacity: alpha });
      });

      const saved = await pdfDoc.save({ useObjectStreams: true });
      downloadBlob(new Blob([saved.slice()], { type: "application/pdf" }), "watermarked.pdf");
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
      slug="pdf-watermark"
      title={t("pdf-watermark.title")}
      icon="Droplet"
      onSample={() => void controller.loadSample()}
      onReset={reset}
      input={
        <ToolPane id="pdf-watermark-input-title" title={ui.t("paneTitle")}>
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
              disabled={!hasFile || !text.trim()}
              busy={busy}
              onClick={() => void apply()}
            />
          }
        >
          <PdfField label={ui.t("textLabel")}>
            <input
              type="text"
              value={text}
              maxLength={80}
              onChange={(event) => setText(event.target.value)}
            />
          </PdfField>
          <PdfSegments<FontStyle>
            label={ui.t("fontLabel")}
            value={font}
            options={fontOptions}
            onChange={setFont}
          />
          <ColorPopover label={ui.t("colorLabel")} value={color} onChange={setColor} />
          <PdfSlider label={ui.t("sizeLabel")} value={size} min={8} max={96} unit=" pt" onChange={setSize} />
          <PdfSlider label={ui.t("opacityLabel")} value={opacity} min={5} max={100} unit="%" onChange={setOpacity} />
          <div className="tp-pdf-field">
            <span className="tp-tool-label">{ui.t("anchorLabel")}</span>
            <div className="tp-pdf-anchor" role="group" aria-label={ui.t("anchorGroupLabel")}>
              {ANCHOR_VALUES.map((point) => (
                <button
                  key={point}
                  type="button"
                  aria-label={anchorLabels[point]}
                  title={anchorLabels[point]}
                  aria-pressed={anchor === point}
                  onClick={() => setAnchor(point)}
                />
              ))}
            </div>
            {tiled ? <p className="tp-pdf-hint">{ui.t("tiledHint")}</p> : null}
          </div>
          <div className="tp-pdf-field">
            <PdfSwitch label={ui.t("tiledLabel")} checked={tiled} onChange={setTiled} />
          </div>
          <PdfSegments<PageRange>
            label={ui.t("pagesLabel")}
            value={pageRange}
            options={rangeOptions}
            onChange={setPageRange}
          />
        </PdfControlRail>
      }
    />
  );
}
