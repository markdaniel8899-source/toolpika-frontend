"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolBadge, ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  useStudioSource,
  StudioInput,
  StudioDrop,
  StudioStage,
  StudioSlider,
  StudioSegments,
  StudioNumber,
  StudioPills,
  ColorPopover,
  StudioDownload,
  useFittedCanvas,
StudioControlRail,
} from "./image-studio-ui";
import {
  baseName,
  clamp,
  downloadCanvas,
  formatBytes,
  newCanvas,
  svgImage,
  type StudioSource,
} from "./image-studio-utils";

type Scale = "1" | "2" | "4";
type BgMode = "transparent" | "white" | "custom";
type WebpMode = "lossy" | "lossless";
type Format = "png" | "jpg" | "webp";

const SCALE_VALUE: Record<Scale, number> = { "1": 1, "2": 2, "4": 4 };
const FORMAT_OPTIONS: { value: Format; label: string }[] = [
  { value: "png", label: "PNG" },
  { value: "jpg", label: "JPG" },
  { value: "webp", label: "WebP" },
];
const BG_OPTIONS: { value: BgMode; label: string }[] = [
  { value: "transparent", label: "Transparent" },
  { value: "white", label: "White" },
  { value: "custom", label: "Custom" },
];
const WEBP_OPTIONS: { value: WebpMode; label: string }[] = [
  { value: "lossy", label: "Lossy" },
  { value: "lossless", label: "Lossless" },
];

export default function SvgToWebp() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({
    id: "svg-to-webp-file",
    sample: "vector",
    accept: "image/svg+xml,.svg",
  });
  const source = studio.source;

  const [scale, setScale] = useState<Scale>("1");
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [sizeKey, setSizeKey] = useState("");
  const [bgMode, setBgMode] = useState<BgMode>("transparent");
  const [customColor, setCustomColor] = useState("#ffffff");
  const [webpMode, setWebpMode] = useState<WebpMode>("lossy");
  const [quality, setQuality] = useState(85);
  const [note, setNote] = useState("");
  const [renderError, setRenderError] = useState("");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const format: Format = "webp";

  // Derive the raster size from the source and the active scale, and let the
  // width/height fields override it until the source or scale changes again.
  const baseWidth = source ? Math.max(1, source.image.naturalWidth) : 0;
  const baseHeight = source ? Math.max(1, source.image.naturalHeight) : 0;
  const factor = SCALE_VALUE[scale];
  const nextSizeKey = `${source?.url ?? "none"}-${scale}`;
  if (nextSizeKey !== sizeKey) {
    setSizeKey(nextSizeKey);
    setSize({ w: Math.round(baseWidth * factor), h: Math.round(baseHeight * factor) });
  }

  useFittedCanvas(canvasRef, `${size.w}x${size.h}-${bgMode}-${customColor}`);

  const renderCanvas = useCallback(async (
    input: StudioSource,
    width: number,
    height: number,
    mode: BgMode,
    color: string,
  ) => {
    const canvas = newCanvas(width, height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    if (mode !== "transparent") {
      ctx.fillStyle = mode === "white" ? "#ffffff" : color;
      ctx.fillRect(0, 0, width, height);
    }
    const markup = input.text?.trim();
    const image = markup ? await svgImage(markup, width, height) : input.image;
    ctx.drawImage(image, 0, 0, width, height);
    return canvas;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source || size.w < 1 || size.h < 1) return;
    let cancelled = false;
    setRenderError("");
    void renderCanvas(source, size.w, size.h, bgMode, customColor)
      .then((rendered) => {
        if (cancelled || !rendered) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        canvas.width = rendered.width;
        canvas.height = rendered.height;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(rendered, 0, 0);
      })
      .catch(() => {
        if (!cancelled) setRenderError("This SVG could not be rasterised in this browser.");
      });
    return () => { cancelled = true; };
  }, [source, size.w, size.h, bgMode, customColor, renderCanvas]);

  const applyScale = (next: Scale) => {
    setScale(next);
    const nextFactor = SCALE_VALUE[next];
    setSize({
      w: Math.round(baseWidth * nextFactor),
      h: Math.round(baseHeight * nextFactor),
    });
  };

  const changeWidth = (value: number) => {
    const width = clamp(Math.round(value), 1, 20000);
    setSize((previous) => ({ w: width, h: previous.h }));
  };

  const changeHeight = (value: number) => {
    const height = clamp(Math.round(value), 1, 20000);
    setSize((previous) => ({ w: previous.w, h: height }));
  };

  const reset = () => {
    studio.clear();
    setScale("1");
    setSize({ w: 0, h: 0 });
    setSizeKey("");
    setBgMode("transparent");
    setCustomColor("#ffffff");
    setWebpMode("lossy");
    setQuality(85);
    setNote("");
    setRenderError("");
  };

  const handleDownload = async () => {
    if (!source || size.w < 1 || size.h < 1) return;
    const canvas = await renderCanvas(source, size.w, size.h, bgMode, customColor);
    if (!canvas) return;
    await downloadCanvas(
      canvas,
      `${baseName(source.file.name)}-converted.webp`,
      "image/webp",
      webpMode === "lossless" ? undefined : quality,
    );
  };

  return (
    <ToolShell
      slug="svg-to-webp"
      title={tw("svg-to-webp.title")}
      icon="FileImage"
      sampleLabel={tw("svg-to-webp.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("svg-to-webp.privacyRibbon")}
      input={
        <ToolPane id="svg-to-webp-stage-title" title={t("preview")}>
          <StudioInput controller={studio} />
          <StudioStage>
            {!source ? (
              <StudioDrop
                controller={studio}
                title={t("dropImageHere")}
                hint="Drop an SVG or press Ctrl+V to paste"
              />
            ) : (
              <canvas ref={canvasRef} width={Math.max(1, size.w)} height={Math.max(1, size.h)} className="max-w-full max-h-full object-contain" />
            )}
          </StudioStage>
          <ImageMeta
            parts={source
              ? [
                  { name: source.file.name },
                  `${source.image.naturalWidth} × ${source.image.naturalHeight}`,
                  formatBytes(source.file.size),
                  "→",
                  `${size.w} × ${size.h}`,
                ]
              : []}
          />
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
          {renderError ? <p className="tp-tool-error" role="alert">{renderError}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane id="svg-to-webp-controls-title" title="">
          <StudioControlRail
            footer={
              <StudioDownload
                label={t("download")}
                disabled={!source || size.w < 1 || size.h < 1}
                onClick={() => void handleDownload()}
              />
            }
          >
            <StudioPills
              label={t("format")}
              value={format}
              options={FORMAT_OPTIONS}
              onChange={(next) => setNote(
                next === format
                  ? ""
                  : `This workspace exports WebP. Use the SVG to ${next.toUpperCase()} tool for ${next.toUpperCase()} output.`,
              )}
            />
            {note ? <ToolBadge tone="warning">{note}</ToolBadge> : null}

            <StudioSegments
              label="Scale"
              value={scale}
              options={[
                { value: "1", label: "1×" },
                { value: "2", label: "2×" },
                { value: "4", label: "4×" },
              ]}
              onChange={applyScale}
            />
            <div className="tp-studio-grid2">
              <StudioNumber label="Width" value={size.w} onChange={changeWidth} />
              <StudioNumber label="Height" value={size.h} onChange={changeHeight} />
            </div>

            <StudioSegments
              label="Background"
              value={bgMode}
              options={BG_OPTIONS}
              onChange={setBgMode}
            />
            {bgMode === "custom" ? (
              <ColorPopover label="Background colour" value={customColor} onChange={setCustomColor} />
            ) : null}

            <StudioSegments
              label="Encoding"
              value={webpMode}
              options={WEBP_OPTIONS}
              onChange={setWebpMode}
            />
            <StudioSlider
              label={t("quality")}
              value={quality}
              min={1}
              max={100}
              unit="%"
              onChange={setQuality}
              disabled={webpMode === "lossless"}
            />
            <p className="tp-tool-hint">
              WebP keeps alpha on a transparent background. Lossless encoding ignores the quality slider.
            </p>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
