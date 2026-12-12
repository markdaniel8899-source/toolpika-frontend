"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ToolBadge, ToolPane, ToolShell, useCopyFeedback } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  ColorPopover, StudioNumber, StudioPills, StudioSegments, StudioStage,
  StudioDownload, useFittedCanvas,
StudioControlRail,
} from "./image-studio-ui";
import {
  clamp, downloadBlob, downloadCanvas, extensionFor, svgDataUrl,
} from "./image-studio-utils";

type PlaceholderFormat = "png" | "webp" | "svg";

interface PresetOption {
  value: string;
  label: string;
  width: number;
  height: number;
}

const PRESETS: PresetOption[] = [
  { value: "og", label: "1200 × 630", width: 1200, height: 630 },
  { value: "square", label: "1080 × 1080", width: 1080, height: 1080 },
  { value: "classic", label: "800 × 600", width: 800, height: 600 },
];

const FORMATS: { value: PlaceholderFormat; label: string }[] = [
  { value: "png", label: "PNG" },
  { value: "webp", label: "WebP" },
  { value: "svg", label: "SVG" },
];

const DEFAULTS = {
  width: 1200,
  height: 630,
  label: "Your text here",
  background: "#151727",
  color: "#ffffff",
  format: "png" as PlaceholderFormat,
};

function escapeXml(value: string) {
  return value
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;")
    .replace(/'/gu, "&apos;");
}

function fontScale(width: number, height: number, label: string) {
  const longest = Math.max(6, label.length);
  return Math.round(clamp(
    Math.min(width / 12, height / 6, (width * 0.86 * 1.55) / longest),
    14,
    220,
  ));
}

function buildSvg(width: number, height: number, label: string, background: string, color: string) {
  const size = fontScale(width, height, label);
  const caption = `${width} × ${height}`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="${escapeXml(background)}"/>`,
    `<text x="${width / 2}" y="${height / 2 - size * 0.12}" text-anchor="middle" dominant-baseline="middle" font-family="Inter, Arial, sans-serif" font-size="${size}" font-weight="700" fill="${escapeXml(color)}">${escapeXml(label)}</text>`,
    `<text x="${width / 2}" y="${height / 2 + size * 0.85}" text-anchor="middle" dominant-baseline="middle" font-family="Inter, Arial, sans-serif" font-size="${Math.max(12, Math.round(size * 0.22))}" font-weight="600" fill="${escapeXml(color)}" opacity="0.65">${escapeXml(caption)}</text>`,
    "</svg>",
  ].join("");
}

export default function PlaceholderImageGenerator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { copied, copy } = useCopyFeedback();
  const [width, setWidth] = useState(DEFAULTS.width);
  const [height, setHeight] = useState(DEFAULTS.height);
  const [label, setLabel] = useState(DEFAULTS.label);
  const [background, setBackground] = useState(DEFAULTS.background);
  const [color, setColor] = useState(DEFAULTS.color);
  const [format, setFormat] = useState<PlaceholderFormat>(DEFAULTS.format);

  const signature = `${width}x${height}:${label}:${background}:${color}`;
  useFittedCanvas(canvasRef, signature);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const size = fontScale(width, height, label);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = color;
    ctx.font = `700 ${size}px Inter, Arial, sans-serif`;
    ctx.fillText(label.slice(0, 120), width / 2, height / 2 - size * 0.12);
    ctx.globalAlpha = 0.65;
    ctx.font = `600 ${Math.max(12, Math.round(size * 0.22))}px Inter, Arial, sans-serif`;
    ctx.fillText(`${width} × ${height}`, width / 2, height / 2 + size * 0.85);
    ctx.globalAlpha = 1;
  }, [width, height, label, background, color]);

  const restoreDefaults = () => {
    setWidth(DEFAULTS.width);
    setHeight(DEFAULTS.height);
    setLabel(DEFAULTS.label);
    setBackground(DEFAULTS.background);
    setColor(DEFAULTS.color);
    setFormat(DEFAULTS.format);
  };

  const handlePreset = (value: string) => {
    const preset = PRESETS.find((item) => item.value === value);
    if (!preset) return;
    setWidth(preset.width);
    setHeight(preset.height);
  };

  const handleDownload = async () => {
    if (format === "svg") {
      const markup = buildSvg(width, height, label, background, color);
      downloadBlob(
        new Blob([markup], { type: "image/svg+xml;charset=utf-8" }),
        `placeholder-${width}x${height}.svg`,
      );
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const mime = format === "webp" ? "image/webp" : "image/png";
    await downloadCanvas(canvas, `placeholder-${width}x${height}.${extensionFor(mime)}`, mime, 92);
  };

  const handleCopy = async () => {
    const dataUrl = format === "svg"
      ? svgDataUrl(buildSvg(width, height, label, background, color))
      : canvasRef.current?.toDataURL(format === "webp" ? "image/webp" : "image/png");
    if (dataUrl) await copy(dataUrl);
  };

  return (
    <ToolShell
      slug="placeholder-image-generator"
      title={tw("placeholder-image-generator.title")}
      icon="ImagePlus"
      sampleLabel={tw("placeholder-image-generator.trySample")}
      resetLabel={t("clear")}
      onSample={restoreDefaults}
      onReset={restoreDefaults}
      bodyClassName="tp-image-body--6-6"
      ribbonNote={tw("placeholder-image-generator.privacyRibbon")}
      input={
        <ToolPane
          id="placeholder-stage-title"
          title="Preview"
          actions={<ToolBadge tone="success">Live preview</ToolBadge>}
        >
          <StudioStage>
            <canvas ref={canvasRef} className="max-w-full max-h-full object-contain" aria-label={`Placeholder preview, ${width} by ${height} pixels`} />
          </StudioStage>
          <ImageMeta parts={[
            `${width} × ${height} px`,
            format.toUpperCase(),
            "No upload needed",
          ]} />
        </ToolPane>
      }
      result={
        <ToolPane id="placeholder-options-title" title="">
          <StudioControlRail
            footer={
              <StudioDownload label="Download" onClick={() => void handleDownload()} />
            }
          >
            <span className="tp-tool-label">Preset</span>
            <StudioPills
              value={PRESETS.find((preset) => preset.width === width && preset.height === height)?.value ?? ""}
              options={PRESETS.map((preset) => ({ value: preset.value, label: preset.label }))}
              onChange={handlePreset}
            />

            <div className="tp-studio-grid2">
              <StudioNumber label="Width" value={width} onChange={setWidth} min={64} max={8192} />
              <StudioNumber label="Height" value={height} onChange={setHeight} min={64} max={8192} />
            </div>

            <label className="tp-studio-field">
              <span className="tp-tool-label">Label</span>
              <input
                type="text"
                className="tp-field-input"
                value={label}
                maxLength={120}
                onChange={(event) => setLabel(event.target.value)}
              />
            </label>

            <ColorPopover label="Background" value={background} onChange={setBackground} />
            <ColorPopover label="Text colour" value={color} onChange={setColor} />

            <StudioSegments
              label={t("format")}
              value={format}
              options={FORMATS}
              onChange={setFormat}
            />

            <p className="tp-field-hint">The preview redraws instantly as you edit. SVG keeps the label editable as text.</p>

          
            <Button
              type="button"
              variant="secondary"
              className="tp-full-button"
              onClick={() => void handleCopy()}
            >
              {copied ? t("copied") : "Copy Data URL"}
            </Button>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
