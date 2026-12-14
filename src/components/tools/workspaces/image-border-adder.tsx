"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  ColorPopover,
  StudioControlRail,
  StudioDownload,
  StudioDrop,
  StudioInput,
  StudioNumber,
  StudioPills,
  StudioSegments,
  StudioSlider,
  StudioStage,
  useFittedCanvas,
  useStudioSource,
} from "./image-studio-ui";
import {
  baseName,
  downloadCanvas,
  formatBytes,
  newCanvas,
  type StudioSource,
} from "./image-studio-utils";
import {
  clampBorder,
  clampPadding,
  clampRadius,
  describeStyle,
  frameSize,
  gradientCss,
  parseHexColor,
  pictureRect,
  SOCIAL_PRESETS,
  type FrameStyle,
} from "./image-border-adder.logic";

const STYLE_OPTIONS: { value: FrameStyle; label: string }[] = [
  { value: "solid", label: "Solid" },
  { value: "gradient", label: "Gradient" },
  { value: "blur", label: "Blurred" },
];

export default function ImageBorderAdder() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({
    id: "image-border-adder-file",
    sample: "photo",
    accept: "image/png,image/jpeg,image/webp,image/gif,image/avif,.png",
  });
  const source = studio.source;

  const [style, setStyle] = useState<FrameStyle>("solid");
  const [presetId, setPresetId] = useState("source");
  const [border, setBorder] = useState(48);
  const [padding, setPadding] = useState(0);
  const [radius, setRadius] = useState(0);
  const [colorA, setColorA] = useState("#4f46e5");
  const [colorB, setColorB] = useState("#0ea5e9");
  const [angle, setAngle] = useState(135);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const sourceSize = useMemo(
    () => ({
      width: source ? Math.max(1, source.image.naturalWidth) : 0,
      height: source ? Math.max(1, source.image.naturalHeight) : 0,
    }),
    [source],
  );

  const preset = useMemo(
    () => SOCIAL_PRESETS.find((entry) => entry.id === presetId) ?? SOCIAL_PRESETS[4],
    [presetId],
  );

  const canvasSize = useMemo(
    () => frameSize(preset, sourceSize, border, padding),
    [preset, sourceSize, border, padding],
  );

  useFittedCanvas(canvasRef, `${canvasSize.width}x${canvasSize.height}-${style}-${colorA}-${colorB}-${angle}`);

  /** Draws the frame, the padding and the picture into one canvas. */
  const renderCanvas = useCallback(
    async (input: StudioSource, width: number, height: number) => {
      const canvas = newCanvas(width, height);
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;

      // The frame itself.
      if (style === "solid") {
        ctx.fillStyle = colorA;
        ctx.fillRect(0, 0, width, height);
      } else if (style === "gradient") {
        const gradient = ctx.createLinearGradient(0, 0, width, height);
        gradient.addColorStop(0, colorA);
        gradient.addColorStop(1, colorB);
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);
      }

      const rect = pictureRect({ width, height }, sourceSize, border, padding);

      // A blurred copy of the picture fills the whole frame behind it.
      if (style === "blur") {
        const backdrop = newCanvas(width, height);
        const backdropCtx = backdrop.getContext("2d");
        if (backdropCtx) {
          const scale = Math.max(width / input.image.naturalWidth, height / input.image.naturalHeight);
          const drawWidth = input.image.naturalWidth * scale;
          const drawHeight = input.image.naturalHeight * scale;
          backdropCtx.filter = "blur(24px)";
          backdropCtx.drawImage(
            input.image,
            (width - drawWidth) / 2,
            (height - drawHeight) / 2,
            drawWidth,
            drawHeight,
          );
          backdropCtx.filter = "none";
          backdropCtx.fillStyle = "rgba(15, 18, 34, 0.45)";
          backdropCtx.fillRect(0, 0, width, height);
          ctx.drawImage(backdrop, 0, 0);
        }
      }

      // The picture itself, with an optional rounded inner corner.
      ctx.save();
      ctx.beginPath();
      if (radius > 0) {
        const r = Math.min(radius, rect.width / 2, rect.height / 2);
        ctx.roundRect(rect.x, rect.y, rect.width, rect.height, r);
        ctx.clip();
      }
      ctx.drawImage(input.image, rect.x, rect.y, rect.width, rect.height);
      ctx.restore();

      return canvas;
    },
    [style, colorA, colorB, angle, sourceSize, border, padding, radius],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source || canvasSize.width < 1 || canvasSize.height < 1) return;
    let cancelled = false;

    void (async () => {
      const rendered = await renderCanvas(source, canvasSize.width, canvasSize.height);
      if (cancelled || !rendered) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      canvas.width = rendered.width;
      canvas.height = rendered.height;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(rendered, 0, 0);
    })();

    return () => {
      cancelled = true;
    };
  }, [source, canvasSize.width, canvasSize.height, renderCanvas]);

  const reset = () => {
    studio.clear();
    setStyle("solid");
    setPresetId("source");
    setBorder(48);
    setPadding(0);
    setRadius(0);
    setColorA("#4f46e5");
    setColorB("#0ea5e9");
    setAngle(135);
  };

  const handleDownload = async () => {
    if (!source || canvasSize.width < 1) return;
    const rendered = await renderCanvas(source, canvasSize.width, canvasSize.height);
    if (!rendered) return;
    await downloadCanvas(rendered, `${baseName(source.file.name)}-framed.png`, "image/png");
  };

  const gradient = gradientCss(colorA, colorB, angle);
  const parsed = parseHexColor(colorA);

  return (
    <ToolShell
      slug="image-border-adder"
      title={tw("image-border-adder.title")}
      icon="Frame"
      sampleLabel={tw("image-border-adder.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("image-border-adder.privacyRibbon")}
      input={
        <ToolPane id="image-border-adder-stage-title" title={t("preview")}>
          <StudioInput controller={studio} />
          <StudioStage>
            {!source ? (
              <StudioDrop
                controller={studio}
                title={t("dropImageHere")}
                hint={tw("image-border-adder.dropHint")}
              />
            ) : (
              <canvas
                ref={canvasRef}
                width={Math.max(1, canvasSize.width)}
                height={Math.max(1, canvasSize.height)}
                className="max-w-full max-h-full object-contain"
              />
            )}
          </StudioStage>
          <ImageMeta
            parts={
              source
                ? [
                    { name: source.file.name },
                    `${sourceSize.width} × ${sourceSize.height}`,
                    formatBytes(source.file.size),
                    "→",
                    `${canvasSize.width} × ${canvasSize.height}`,
                  ]
                : []
            }
          />
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane id="image-border-adder-controls-title" title="">
          <StudioControlRail
            footer={
              <StudioDownload
                label={t("download")}
                disabled={!source || canvasSize.width < 1}
                onClick={() => void handleDownload()}
              />
            }
          >
            <StudioSegments
              label={tw("image-border-adder.styleLabel")}
              value={style}
              options={STYLE_OPTIONS}
              onChange={setStyle}
            />
            <p className="tp-tool-hint">{describeStyle(style)}</p>

            <StudioPills
              label={tw("image-border-adder.presetLabel")}
              value={presetId}
              options={SOCIAL_PRESETS.map((entry) => ({ value: entry.id, label: entry.label }))}
              onChange={setPresetId}
            />

            <StudioSlider
              label={tw("image-border-adder.borderLabel")}
              value={border}
              min={0}
              max={400}
              unit="px"
              onChange={(value) => setBorder(clampBorder(value))}
            />
            <StudioSlider
              label={tw("image-border-adder.paddingLabel")}
              value={padding}
              min={0}
              max={200}
              unit="px"
              onChange={(value) => setPadding(clampPadding(value))}
            />
            <StudioSlider
              label={tw("image-border-adder.radiusLabel")}
              value={radius}
              min={0}
              max={400}
              unit="px"
              onChange={(value) => setRadius(clampRadius(value))}
            />

            {style === "solid" ? (
              <ColorPopover
                label={tw("image-border-adder.colorLabel")}
                value={colorA}
                onChange={setColorA}
                swatches={["#4f46e5", "#0ea5e9", "#111827", "#f59e0b", "#e11d48", "#0f766e"]}
              />
            ) : null}

            {style === "gradient" ? (
              <>
                <ColorPopover
                  label={tw("image-border-adder.colorALabel")}
                  value={colorA}
                  onChange={setColorA}
                  swatches={["#4f46e5", "#0ea5e9", "#111827", "#f59e0b", "#e11d48"]}
                />
                <ColorPopover
                  label={tw("image-border-adder.colorBLabel")}
                  value={colorB}
                  onChange={setColorB}
                  swatches={["#0ea5e9", "#22c55e", "#facc15", "#a855f7", "#f43f5e"]}
                />
                <StudioSlider
                  label={tw("image-border-adder.angleLabel")}
                  value={angle}
                  min={0}
                  max={359}
                  unit="°"
                  onChange={setAngle}
                />
                <p
                  className="tp-tool-hint"
                  style={{
                    height: 22,
                    borderRadius: 8,
                    background: gradient,
                    border: "1px solid var(--border)",
                  }}
                />
              </>
            ) : null}

            <div className="tp-studio-grid2">
              <StudioNumber
                label={tw("image-border-adder.borderLabel")}
                value={border}
                onChange={(value) => setBorder(clampBorder(value))}
              />
              <StudioNumber
                label={tw("image-border-adder.paddingLabel")}
                value={padding}
                onChange={(value) => setPadding(clampPadding(value))}
              />
            </div>
            {parsed ? (
              <p className="tp-tool-hint">
                {tw("image-border-adder.outputHint")} {canvasSize.width} × {canvasSize.height} px
              </p>
            ) : null}
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
