"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolBadge, ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  useStudioSource, StudioInput, StudioDrop, StudioStage, StudioSlider,
  StudioSegments, StudioPills, ColorPopover, StudioDownload, StudioControlRail,
  StudioCompareStage, useFittedCanvas, type StudioCompareMode,
} from "./image-studio-ui";
import {
  baseName, clamp, downloadCanvas, formatBytes, hexToRgb,
} from "./image-studio-utils";

type FilterMode = "grayscale" | "duotone";
type PaletteId = "indigoMint" | "sunsetGold" | "cyberpunk" | "sepia";

interface Palette {
  id: PaletteId;
  label: string;
  shadow: string;
  highlight: string;
}

const MODES: { value: FilterMode; label: string }[] = [
  { value: "grayscale", label: "Grayscale" },
  { value: "duotone", label: "Duotone" },
];

const PALETTES: Palette[] = [
  { id: "indigoMint", label: "Indigo & Mint", shadow: "#312e81", highlight: "#5ee0b0" },
  { id: "sunsetGold", label: "Sunset Gold", shadow: "#7c2d12", highlight: "#fcd34d" },
  { id: "cyberpunk", label: "Cyberpunk", shadow: "#0f172a", highlight: "#f472b6" },
  { id: "sepia", label: "Sepia", shadow: "#3b2a1d", highlight: "#e8d5b5" },
];

export default function GrayscaleDuotone() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({ id: "duotone-file", sample: "raster" });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<FilterMode>("grayscale");
  const [paletteId, setPaletteId] = useState<PaletteId>("indigoMint");
  const [shadow, setShadow] = useState(PALETTES[0]?.shadow ?? "#312e81");
  const [highlight, setHighlight] = useState(PALETTES[0]?.highlight ?? "#5ee0b0");
  const [contrast, setContrast] = useState(0);
  const [compareMode, setCompareMode] = useState<StudioCompareMode>("split");

  const sourceWidth = studio.source?.image.naturalWidth ?? 0;
  const sourceHeight = studio.source?.image.naturalHeight ?? 0;
  useFittedCanvas(canvasRef, `${sourceWidth}x${sourceHeight}:${mode}:${shadow}:${highlight}:${contrast}`);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (!studio.source || !canvas || !ctx) return;
    const { image } = studio.source;
    if (canvas.width !== image.naturalWidth || canvas.height !== image.naturalHeight) {
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0);

    const frame = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = frame.data;
    const [darkR, darkG, darkB] = hexToRgb(shadow);
    const [lightR, lightG, lightB] = hexToRgb(highlight);
    const adjustment = contrast * 2.55;
    const factor = (259 * (adjustment + 255)) / (255 * (259 - adjustment));

    for (let offset = 0; offset < pixels.length; offset += 4) {
      if (pixels[offset + 3] === 0) continue;
      const luminance =
        0.2126 * (pixels[offset] ?? 0) +
        0.7152 * (pixels[offset + 1] ?? 0) +
        0.0722 * (pixels[offset + 2] ?? 0);
      const tone = clamp((luminance - 128) * factor + 128, 0, 255);
      if (mode === "grayscale") {
        pixels[offset] = tone;
        pixels[offset + 1] = tone;
        pixels[offset + 2] = tone;
      } else {
        const position = tone / 255;
        pixels[offset] = darkR + (lightR - darkR) * position;
        pixels[offset + 1] = darkG + (lightG - darkG) * position;
        pixels[offset + 2] = darkB + (lightB - darkB) * position;
      }
    }
    ctx.putImageData(frame, 0, 0);
  }, [studio.source, mode, shadow, highlight, contrast]);

  const choosePalette = (value: string) => {
    const palette = PALETTES.find((item) => item.id === value);
    if (!palette) return;
    setPaletteId(palette.id);
    setShadow(palette.shadow);
    setHighlight(palette.highlight);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!studio.source || !canvas) return;
    void downloadCanvas(
      canvas,
      `${baseName(studio.source.file.name)}-${mode}.png`,
    );
  };

  const handleReset = () => {
    studio.clear();
    setMode("grayscale");
    setPaletteId("indigoMint");
    setShadow(PALETTES[0]?.shadow ?? "#312e81");
    setHighlight(PALETTES[0]?.highlight ?? "#5ee0b0");
    setContrast(0);
    setCompareMode("split");
  };

  return (
    <ToolShell
      slug="grayscale-duotone"
      title={tw("grayscale-duotone.title")}
      icon="Contrast"
      sampleLabel={tw("grayscale-duotone.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={handleReset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("grayscale-duotone.privacyRibbon")}
      input={
        <ToolPane id="duotone-stage-title" title="Preview">
          <StudioInput controller={studio} />
          {!studio.source ? (
            <StudioStage>
              <StudioDrop controller={studio} title={t("dropImageHere")} hint="Drop, browse or press Ctrl+V to paste" />
            </StudioStage>
          ) : (
            <StudioCompareStage
              originalSrc={studio.source.url}
              mode={compareMode}
              onModeChange={setCompareMode}
              originalLabel="Original"
              editedLabel={mode === "grayscale" ? "Grayscale" : "Duotone"}
            >
              <canvas ref={canvasRef} className="max-w-full max-h-full object-contain" aria-label="Filtered image preview" />
            </StudioCompareStage>
          )}
          <ImageMeta parts={studio.source ? [
            { name: studio.source.file.name },
            `${sourceWidth} × ${sourceHeight}`,
            formatBytes(studio.source.file.size),
          ] : []} />
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="duotone-options-title"
          title=""
          actions={
            <ToolBadge tone={studio.source ? "accent" : "neutral"}>
              {studio.source ? mode === "grayscale" ? "Rec. 709 grayscale" : "Duotone" : t("noImage")}
            </ToolBadge>
          }
        >
          <StudioControlRail
            footer={
              <StudioDownload
                label={t("download")}
                disabled={!studio.source}
                onClick={handleDownload}
              />
            }
          >
            <StudioSegments label="Mode" value={mode} options={MODES} onChange={setMode} />

            {mode === "duotone" ? (
              <>
                <StudioPills
                  label="Palette"
                  value={paletteId}
                  options={PALETTES.map((palette) => ({ value: palette.id, label: palette.label }))}
                  onChange={choosePalette}
                />
                <div className="tp-duotone-colors">
                  <ColorPopover label="Shadows" value={shadow} onChange={setShadow} />
                  <ColorPopover label="Highlights" value={highlight} onChange={setHighlight} />
                </div>
              </>
            ) : (
              <p className="tp-field-hint">Rec. 709 luminance weights: 0.2126 R, 0.7152 G, 0.0722 B.</p>
            )}

            <StudioSlider
              label="Contrast"
              value={contrast}
              min={-100}
              max={100}
              step={1}
              unit="%"
              onChange={setContrast}
            />

            <p className="tp-field-hint">Alpha is preserved, so transparent edges stay soft.</p>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
