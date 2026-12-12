"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { useTranslations } from "next-intl";
import { ToolBadge, ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  useStudioSource,
  StudioInput,
  StudioDrop,
  StudioStage,
  StudioSlider,
  StudioPills,
  StudioSegments,
  StudioSwitch,
  StudioFontMenu,
  ColorPopover,
  StudioDownload,
  StudioControlRail,
  StudioFormatToggle,
  StudioImage,
} from "./image-studio-ui";
import {
  ensureFontsLoaded,
  findStudioFont,
  studioFontCanvas,
  studioFontCss,
} from "./image-studio-fonts";
import {
  baseName,
  clamp,
  formatBytes,
  newCanvas,
  saveStudioCanvas,
  type StudioOutputFormat,
} from "./image-studio-utils";

type ExportScale = "1" | "2" | "4";
type PaintOrder = "behind" | "over";
type CaseMode = "upper" | "keep";

const SCALE_OPTIONS: { value: ExportScale; label: string }[] = [
  { value: "1", label: "1×" },
  { value: "2", label: "2×" },
  { value: "4", label: "4×" },
];

const PAINT_ORDER_OPTIONS: { value: PaintOrder; label: string }[] = [
  { value: "behind", label: "Outline behind" },
  { value: "over", label: "Outline over" },
];

const CASE_OPTIONS: { value: CaseMode; label: string }[] = [
  { value: "upper", label: "UPPERCASE" },
  { value: "keep", label: "Keep as typed" },
];

interface Caption {
  id: number;
  text: string;
  /** Normalised position inside the image: 0–1 on both axes. */
  x: number;
  y: number;
}

function defaultCaptions(): Caption[] {
  return [
    { id: 0, text: "TOP TEXT", x: 0.5, y: 0.08 },
    { id: 1, text: "BOTTOM TEXT", x: 0.5, y: 0.9 },
  ];
}

/** Word wrapping shared by the HTML overlay and the canvas export. */
function wrapCaption(text: string, limit: number, upper: boolean) {
  const paragraphs = text
    .split(/\n+/u)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  const result: string[][] = [];
  for (const paragraph of paragraphs) {
    const words = (upper ? paragraph.toUpperCase() : paragraph).split(/\s+/u).filter(Boolean);
    const lines: string[] = [];
    let current = "";
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (`${current} ${word}`.length <= limit) {
        current = `${current} ${word}`;
      } else {
        lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    if (lines.length) result.push(lines);
  }
  return result.length > 0 ? result : [[""]];
}

export default function MemeGenerator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({ id: "meme-generator-file", sample: "photo" });

  const [captions, setCaptions] = useState<Caption[]>(defaultCaptions);
  const [selected, setSelected] = useState<number | null>(null);
  const [font, setFont] = useState("impact");
  const [textColor, setTextColor] = useState("#ffffff");
  const [strokeColor, setStrokeColor] = useState("#17181c");
  const [size, setSize] = useState(64);
  const [strokeWidth, setStrokeWidth] = useState(8);
  const [paintOrder, setPaintOrder] = useState<PaintOrder>("behind");
  const [caseMode, setCaseMode] = useState<CaseMode>("upper");
  const [transparent, setTransparent] = useState(false);
  const [scale, setScale] = useState<ExportScale>("1");
  const [format, setFormat] = useState<StudioOutputFormat>("png");
  const [dragId, setDragId] = useState<number | null>(null);
  const [wrapWidth, setWrapWidth] = useState(0);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const nextId = useRef(2);

  useEffect(() => {
    const element = wrapRef.current;
    if (!element) return;
    const measure = () => setWrapWidth(element.clientWidth || 0);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [studio.source?.url]);

  const setCaptionText = useCallback((id: number, text: string) => {
    setCaptions((previous) =>
      previous.map((caption) => (caption.id === id ? { ...caption, text } : caption)),
    );
  }, []);

  const addCaption = () => {
    const id = nextId.current;
    nextId.current += 1;
    setCaptions((previous) => [...previous, { id, text: "YOUR TEXT", x: 0.5, y: 0.5 }]);
    setSelected(id);
  };

  const removeCaption = (id: number) => {
    if (id < 2) return;
    setCaptions((previous) => previous.filter((caption) => caption.id !== id));
    setSelected((current) => (current === id ? null : current));
  };

  const startDrag = (event: ReactPointerEvent<HTMLDivElement>, id: number) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragId(id);
    setSelected(id);
  };

  const dragLayer = (event: ReactPointerEvent<HTMLDivElement>, id: number) => {
    if (dragId !== id) return;
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    const x = clamp((event.clientX - rect.left) / rect.width, 0.03, 0.97);
    const y = clamp((event.clientY - rect.top) / rect.height, 0.03, 0.97);
    setCaptions((previous) =>
      previous.map((caption) => (caption.id === id ? { ...caption, x, y } : caption)),
    );
  };

  const reset = () => {
    studio.clear();
    setCaptions(defaultCaptions());
    setSelected(null);
    setDragId(null);
    setFont("impact");
    setTextColor("#ffffff");
    setStrokeColor("#17181c");
    setSize(64);
    setStrokeWidth(8);
    setPaintOrder("behind");
    setCaseMode("upper");
    setTransparent(false);
    setScale("1");
    setFormat("png");
    nextId.current = 2;
  };

  const handleDownload = async () => {
    const source = studio.source;
    if (!source) return;
    const multiplier = Number(scale);
    const width = Math.max(1, Math.round(source.image.naturalWidth * multiplier));
    const height = Math.max(1, Math.round(source.image.naturalHeight * multiplier));
    const option = findStudioFont(font);
    const stack = studioFontCanvas(option);
    await ensureFontsLoaded(stack, option.weight);

    const canvas = newCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // A transparent export keeps only the caption text, with no photo behind it.
    if (!transparent) {
      ctx.drawImage(source.image, 0, 0, width, height);
    }
    const fontPx = Math.max(8, (size / 100) * (width / 10));
    const lineHeight = fontPx * 1.05;
    const limit = clamp(Math.round((width / fontPx) * 1.6), 8, 26);
    ctx.font = `900 ${fontPx}px ${stack}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";
    ctx.miterLimit = 2;
    ctx.fillStyle = textColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(0, (fontPx / 12) * (strokeWidth / 8));

    for (const caption of captions) {
      const paragraphs = wrapCaption(caption.text, limit, caseMode === "upper");
      const rows: { line: string; gap: number }[] = [];
      paragraphs.forEach((paragraph, paragraphIndex) => {
        paragraph.forEach((line) => {
          rows.push({ line, gap: paragraphIndex > 0 && rows.length > 0 ? 1 : 0 });
        });
      });
      let offset = 0;
      rows.forEach((row) => {
        offset += row.gap;
        const y = clamp(
          caption.y * height + (offset - (rows.length - 1) / 2) * lineHeight,
          lineHeight / 2,
          height - lineHeight / 2,
        );
        if (paintOrder === "behind") {
          ctx.strokeText(row.line, caption.x * width, y);
          ctx.fillText(row.line, caption.x * width, y);
        } else {
          ctx.fillText(row.line, caption.x * width, y);
          ctx.strokeText(row.line, caption.x * width, y);
        }
        offset += 1;
      });
    }
    await saveStudioCanvas(
      canvas,
      `${baseName(source.file.name)}-meme${multiplier > 1 ? `-${multiplier}x` : ""}`,
      format,
    );
  };

  const displayFont = wrapWidth > 0 ? Math.max(9, (size / 100) * (wrapWidth / 10)) : size / 2;
  const displayLimit = clamp(Math.round((wrapWidth / Math.max(1, displayFont)) * 1.6), 8, 26);
  const outlineWidth = Math.max(0, (displayFont / 12) * (strokeWidth / 8));
  const overlayFont = studioFontCss(findStudioFont(font));

  return (
    <ToolShell
      slug="meme-generator"
      title={tw("meme-generator.title")}
      icon="MessageSquareText"
      sampleLabel={tw("meme-generator.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("meme-generator.privacyRibbon")}
      input={
        <ToolPane id="meme-generator-stage-title" title={t("preview")}>
          <StudioInput controller={studio} />
          <StudioStage>
            {!studio.source ? (
              <StudioDrop
                controller={studio}
                title={t("dropImageHere")}
                hint="Drop, browse or press Ctrl+V to paste"
              />
            ) : (
              <div
                ref={wrapRef}
                className="tp-studio-preview"
                style={{
                  position: "relative",
                  display: "inline-grid",
                  placeItems: "center",
                  width: "max-content",
                  maxWidth: "100%",
                  minHeight: 0,
                  padding: 0,
                }}
              >
                <StudioImage src={studio.source.url} alt={t("preview")} />
                {captions.map((caption) => (
                  <div
                    key={caption.id}
                    className={`tp-studio-meme-layer${selected === caption.id ? " sel" : ""}`}
                    style={{
                      left: `${caption.x * 100}%`,
                      top: `${caption.y * 100}%`,
                      width: "92%",
                      color: textColor,
                      fontFamily: overlayFont,
                      fontSize: `${displayFont}px`,
                      textAlign: "center",
                      WebkitTextStroke: `${outlineWidth}px ${strokeColor}`,
                      paintOrder: paintOrder === "behind" ? "stroke fill" : "fill stroke",
                    }}
                    onPointerDown={(event) => startDrag(event, caption.id)}
                    onPointerMove={(event) => dragLayer(event, caption.id)}
                    onPointerUp={() => setDragId(null)}
                    onPointerCancel={() => setDragId(null)}
                    role="button"
                    tabIndex={0}
                    aria-label={`Caption: ${wrapCaption(caption.text, displayLimit, caseMode === "upper").flat().join(" ")}. Drag to move.`}
                    onKeyDown={(event) => {
                      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" &&
                          event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
                      event.preventDefault();
                      const step = event.shiftKey ? 0.05 : 0.01;
                      const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
                      const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
                      setSelected(caption.id);
                      setCaptions((previous) => previous.map((item) => item.id === caption.id
                        ? { ...item, x: clamp(item.x + dx, 0.03, 0.97), y: clamp(item.y + dy, 0.03, 0.97) }
                        : item));
                    }}
                  >
                    {wrapCaption(caption.text, displayLimit, caseMode === "upper").map((paragraph, paragraphIndex) => (
                      <span key={paragraphIndex} style={{ display: "block" }}>
                        {paragraph.join("\n")}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </StudioStage>
          <ImageMeta
            parts={studio.source
              ? [
                  { name: studio.source.file.name },
                  `${studio.source.image.naturalWidth} × ${studio.source.image.naturalHeight}`,
                  formatBytes(studio.source.file.size),
                ]
              : []}
          />
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="meme-generator-controls-title"
          title=""
          actions={selected !== null ? <ToolBadge tone="accent">Layer {selected < 2 ? (selected === 0 ? "top" : "bottom") : selected - 1}</ToolBadge> : undefined}
        >
          <StudioControlRail
            footer={
              <StudioDownload
                label={t("download")}
                disabled={!studio.source}
                onClick={() => void handleDownload()}
              />
            }
          >
            <div className="tp-studio-field">
              <span className="tp-tool-label">Top text</span>
              <input
                className="h-10 px-3 rounded-lg text-sm"
                value={captions[0]?.text ?? ""}
                onChange={(event) => setCaptionText(0, event.target.value)}
              />
            </div>
            <div className="tp-studio-field">
              <span className="tp-tool-label">Bottom text</span>
              <input
                className="h-10 px-3 rounded-lg text-sm"
                value={captions[1]?.text ?? ""}
                onChange={(event) => setCaptionText(1, event.target.value)}
              />
            </div>

            <button type="button" className="tp-full-button" onClick={addCaption}>
              + Add custom text
            </button>

            {captions.filter((caption) => caption.id >= 2).map((caption) => (
              <div className="tp-studio-field" key={caption.id}>
                <div className="tp-studio-field-head">
                  <label>Custom text {caption.id - 1}</label>
                  <button
                    type="button"
                    className="tp-image-pill"
                    onClick={() => removeCaption(caption.id)}
                    aria-label={`Remove custom text ${caption.id - 1}`}
                  >
                    Remove
                  </button>
                </div>
                <textarea
                  className="tp-field-input"
                  rows={2}
                  value={caption.text}
                  onChange={(event) => setCaptionText(caption.id, event.target.value)}
                  onFocus={() => setSelected(caption.id)}
                />
              </div>
            ))}

            <StudioFontMenu label="Font" value={font} onChange={setFont} />
            <ColorPopover label="Text colour" value={textColor} onChange={setTextColor} />
            <ColorPopover label="Stroke colour" value={strokeColor} onChange={setStrokeColor} />
            <StudioSlider label="Text size" value={size} min={20} max={140} unit="%" onChange={setSize} />
            <StudioSlider label="Outline width" value={strokeWidth} min={0} max={40} unit="%" onChange={setStrokeWidth} />
            <StudioSegments<PaintOrder>
              label="Outline paint order"
              value={paintOrder}
              options={PAINT_ORDER_OPTIONS}
              onChange={setPaintOrder}
            />
            <StudioSegments<CaseMode>
              label="Letter case"
              value={caseMode}
              options={CASE_OPTIONS}
              onChange={setCaseMode}
            />
            <StudioSwitch
              label="Transparent background"
              checked={transparent}
              onChange={setTransparent}
            />
            <StudioPills<ExportScale>
              label="Export size"
              value={scale}
              options={SCALE_OPTIONS}
              onChange={setScale}
            />
            <StudioFormatToggle value={format} onChange={setFormat} />
            <p className="tp-tool-hint">
              Transparent background exports the captions on an empty canvas, ready to layer over your own
              artwork. PNG keeps the alpha channel; JPG flattens it onto white. Export size multiplies the
              source resolution. Press Enter in a caption box to start a new line.
            </p>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
