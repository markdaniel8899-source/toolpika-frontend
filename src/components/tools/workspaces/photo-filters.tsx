"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  useStudioSource,
  StudioInput,
  StudioDrop,
  StudioStage,
  StudioSlider,
  StudioPills,
  StudioControlRail,
  StudioCompareStage,
  StudioDownload,
  StudioFormatToggle,
  useFittedCanvas,
  type StudioCompareMode,
} from "./image-studio-ui";
import {
  clamp,
  formatBytes,
  baseName,
  saveStudioCanvas,
  type StudioOutputFormat,
} from "./image-studio-utils";

type Preset = "original" | "vivid" | "warm" | "cool" | "noir" | "vintage";

const PRESET_OPTIONS: { value: Preset; label: string }[] = [
  { value: "original", label: "Original" },
  { value: "vivid", label: "Vivid" },
  { value: "warm", label: "Warm" },
  { value: "cool", label: "Cool" },
  { value: "noir", label: "B&W Noir" },
  { value: "vintage", label: "Vintage" },
];

interface Adjustments {
  brightness: number;
  contrast: number;
  saturation: number;
  exposure: number;
  warmth: number;
  highlights: number;
}

const PRESETS: Record<Preset, Adjustments & { extra: string }> = {
  original: { brightness: 100, contrast: 100, saturation: 100, exposure: 0, warmth: 0, highlights: 0, extra: "" },
  vivid: { brightness: 105, contrast: 118, saturation: 155, exposure: 0, warmth: 6, highlights: 8, extra: "" },
  warm: { brightness: 108, contrast: 105, saturation: 122, exposure: 0.3, warmth: 34, highlights: 6, extra: "sepia(0.12)" },
  cool: { brightness: 102, contrast: 112, saturation: 112, exposure: -0.25, warmth: -28, highlights: 4, extra: "hue-rotate(178deg)" },
  noir: { brightness: 105, contrast: 132, saturation: 0, exposure: 0, warmth: 0, highlights: 12, extra: "grayscale(1)" },
  vintage: { brightness: 102, contrast: 92, saturation: 78, exposure: 0.25, warmth: 22, highlights: 10, extra: "sepia(0.22)" },
};

/**
 * Lift only the bright end of the tonal range. Pixels below the pivot are left
 * untouched, so shadows keep their depth while highlights recover detail.
 */
function applyHighlights(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  amount: number,
) {
  if (!amount) return;
  const frame = ctx.getImageData(0, 0, width, height);
  const data = frame.data;
  const strength = amount / 100;
  const pivot = 0.6;
  for (let index = 0; index < data.length; index += 4) {
    if (!data[index + 3]) continue;
    const luminance =
      (data[index] * 0.2126 + data[index + 1] * 0.7152 + data[index + 2] * 0.0722) / 255;
    const mask = Math.max(0, luminance - pivot) / (1 - pivot);
    const factor = 1 + strength * 0.65 * mask;
    data[index] = Math.min(255, data[index] * factor);
    data[index + 1] = Math.min(255, data[index + 1] * factor);
    data[index + 2] = Math.min(255, data[index + 2] * factor);
  }
  ctx.putImageData(frame, 0, 0);
}

/** Push the image warm or cool with a soft-light colour wash. */
function applyWarmth(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  amount: number,
) {
  if (!amount) return;
  const alpha = Math.min(0.42, Math.abs(amount) / 100) * 0.75;
  const colour = amount > 0 ? "rgb(255, 146, 54)" : "rgb(54, 122, 255)";
  ctx.save();
  ctx.globalCompositeOperation = "soft-light";
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export default function PhotoFilters() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({ id: "photo-filters-file", sample: "photo" });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [preset, setPreset] = useState<Preset>("original");
  const [adjustments, setAdjustments] = useState<Adjustments>({ ...PRESETS.original });
  const [compareMode, setCompareMode] = useState<StudioCompareMode>("split");
  const [format, setFormat] = useState<StudioOutputFormat>("png");

  const source = studio.source;

  const filter = `${PRESETS[preset].extra} brightness(${clamp(adjustments.brightness * 2 ** adjustments.exposure, 0, 800)}%) contrast(${adjustments.contrast}%) saturate(${adjustments.saturation}%)`.trim();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    const width = source.image.naturalWidth;
    const height = source.image.naturalHeight;
    if (!width || !height) return;

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, width, height);
    ctx.filter = filter;
    ctx.drawImage(source.image, 0, 0, width, height);
    ctx.filter = "none";
    applyHighlights(ctx, width, height, adjustments.highlights);
    applyWarmth(ctx, width, height, adjustments.warmth);
  }, [source, filter, adjustments.highlights, adjustments.warmth]);

  const signature = source
    ? `${source.url}:${source.image.naturalWidth}x${source.image.naturalHeight}:${filter}`
    : "empty";
  useFittedCanvas(canvasRef, signature);

  const applyPreset = (next: Preset) => {
    setPreset(next);
    setAdjustments({
      brightness: PRESETS[next].brightness,
      contrast: PRESETS[next].contrast,
      saturation: PRESETS[next].saturation,
      exposure: PRESETS[next].exposure,
      warmth: PRESETS[next].warmth,
      highlights: PRESETS[next].highlights,
    });
  };

  const setField = (field: keyof Adjustments, value: number) => {
    setAdjustments((previous) => ({ ...previous, [field]: value }));
  };

  const reset = () => {
    studio.clear();
    applyPreset("original");
    setCompareMode("split");
    setFormat("png");
  };

  const handleDownload = () => {
    if (!studio.source || !canvasRef.current) return;
    void saveStudioCanvas(
      canvasRef.current,
      `${baseName(studio.source.file.name)}-filtered`,
      format,
    );
  };

  return (
    <ToolShell
      slug="photo-filters"
      title={tw("photo-filters.title")}
      icon="SlidersHorizontal"
      sampleLabel={tw("photo-filters.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("photo-filters.privacyRibbon")}
      input={
        <ToolPane id="filters-stage-title" title="Preview">
          <StudioInput controller={studio} />
          {!source ? (
            <StudioStage>
              <StudioDrop controller={studio} title={t("dropImageHere")} hint="Drop, browse or press Ctrl+V to paste" />
            </StudioStage>
          ) : (
            <StudioCompareStage
              originalSrc={source.url}
              mode={compareMode}
              onModeChange={setCompareMode}
              originalLabel="Original"
              editedLabel="Filtered"
            >
              <canvas ref={canvasRef} className="max-w-full max-h-full object-contain" aria-label="Filtered image preview" />
            </StudioCompareStage>
          )}
          <ImageMeta parts={studio.source ? [
            { name: studio.source.file.name },
            `${source?.image.naturalWidth} × ${source?.image.naturalHeight}`,
            formatBytes(studio.source.file.size),
            `Filter: ${filter}`,
          ] : []} />
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane id="filters-controls-title" title="">
          <StudioControlRail
            footer={
              <StudioDownload
                label={t("download")}
                disabled={!studio.source}
                onClick={handleDownload}
              />
            }
          >
            <StudioPills label="Preset" value={preset} options={PRESET_OPTIONS} onChange={applyPreset} />
            <StudioSlider label="Brightness" value={adjustments.brightness} min={0} max={200} unit="%" onChange={(value) => setField("brightness", value)} />
            <StudioSlider label="Contrast" value={adjustments.contrast} min={0} max={200} unit="%" onChange={(value) => setField("contrast", value)} />
            <StudioSlider label="Saturation" value={adjustments.saturation} min={0} max={200} unit="%" onChange={(value) => setField("saturation", value)} />
            <StudioSlider label="Exposure" value={adjustments.exposure} min={-2} max={2} step={0.1} unit=" stops" onChange={(value) => setField("exposure", value)} />
            <StudioSlider label="Warmth" value={adjustments.warmth} min={-100} max={100} onChange={(value) => setField("warmth", value)} />
            <StudioSlider label="Highlights" value={adjustments.highlights} min={-100} max={100} onChange={(value) => setField("highlights", value)} />
            <StudioFormatToggle value={format} onChange={setFormat} />

            <div className="tp-image-pills">
              <button type="button" className="tp-image-pill" onClick={() => applyPreset("original")}>
                Reset adjustments
              </button>
            </div>
            <p className="tp-tool-hint">
              Exposure is measured in stops, where one stop doubles the light. Warmth shifts the
              colour temperature and Highlights lifts only the bright end of the tonal range.
            </p>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
