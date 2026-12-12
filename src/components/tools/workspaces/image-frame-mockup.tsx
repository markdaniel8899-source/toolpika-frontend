"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolBadge, ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  ColorPopover,
  StudioDownload,
  StudioDrop,
  StudioInput,
  StudioPills,
  StudioSegments,
  StudioSlider,
  StudioStage,
  useFittedCanvas,
  useStudioSource,
StudioControlRail,
} from "./image-studio-ui";
import {
  baseName,
  clamp,
  downloadCanvas,
  drawCover,
  formatBytes,
  roundRectPath,
} from "./image-studio-utils";

type FrameStyle = "clean" | "browser" | "polaroid" | "shadow";
type Shadow = "none" | "soft" | "elevated";

const STYLE_OPTIONS: { value: FrameStyle; label: string }[] = [
  { value: "clean", label: "Clean Border" },
  { value: "browser", label: "macOS Browser" },
  { value: "polaroid", label: "Polaroid Card" },
  { value: "shadow", label: "Rounded Shadow" },
];

const SHADOW_OPTIONS: { value: Shadow; label: string }[] = [
  { value: "none", label: "None" },
  { value: "soft", label: "Soft" },
  { value: "elevated", label: "Elevated" },
];

const BACKDROPS = [
  { value: "linear-gradient(135deg,#eef2ff,#fdf2f8)", label: "Lilac" },
  { value: "linear-gradient(135deg,#17181c,#5b4bff)", label: "Indigo" },
  { value: "linear-gradient(135deg,#fef3c7,#fed7aa)", label: "Sunset" },
  { value: "linear-gradient(135deg,#ecfdf5,#d1fae5)", label: "Mint" },
];

export default function ImageFrameMockup() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({ id: "image-frame-mockup-file", sample: "photo" });
  const source = studio.source;

  const [style, setStyle] = useState<FrameStyle>("browser");
  const [padding, setPadding] = useState(24);
  const [radius, setRadius] = useState(12);
  const [shadow, setShadow] = useState<Shadow>("soft");
  const [backdrop, setBackdrop] = useState(BACKDROPS[0].value);
  const [customColor, setCustomColor] = useState("#eef2ff");
  const [useCustom, setUseCustom] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const signature = `${source?.url ?? "none"}-${style}-${padding}-${radius}-${shadow}-${backdrop}-${customColor}-${useCustom}`;

  useFittedCanvas(canvasRef, signature);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    const width = 1200;
    const height = style === "polaroid" ? Math.round(width / 0.8) : Math.round(width / (16 / 9));
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const gradient = ctx.createLinearGradient(0, 0, width, height);
    if (useCustom) {
      gradient.addColorStop(0, customColor);
      gradient.addColorStop(1, customColor);
    } else {
      const matches = backdrop.match(/#[0-9a-fA-F]{6}/gu) ?? ["#eef2ff", "#fdf2f8"];
      gradient.addColorStop(0, matches[0]);
      gradient.addColorStop(1, matches[1] ?? matches[0]);
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    const pad = Math.min(padding * 2, width * 0.18);
    const x = pad;
    const y = pad;
    const boxWidth = width - 2 * pad;
    const boxHeight = height - 2 * pad;
    const frameRadius = style === "polaroid" ? 4 : radius;

    ctx.save();
    if (shadow !== "none") {
      ctx.shadowColor = `rgba(23,24,28,${shadow === "soft" ? 0.18 : 0.32})`;
      ctx.shadowBlur = shadow === "soft" ? 22 : 46;
      ctx.shadowOffsetY = shadow === "soft" ? 8 : 20;
    }
    ctx.fillStyle = "#ffffff";
    roundRectPath(ctx, x, y, boxWidth, boxHeight, frameRadius);
    ctx.fill();
    ctx.restore();

    const topInset = style === "browser" ? 36 : 8;
    const bottomInset = style === "polaroid" ? 56 : 8;
    const innerX = x + 8;
    const innerY = y + topInset;
    const innerWidth = boxWidth - 16;
    const innerHeight = boxHeight - topInset - bottomInset;

    ctx.save();
    roundRectPath(ctx, innerX, innerY, innerWidth, innerHeight, Math.max(0, radius - 6));
    ctx.clip();
    drawCover(
      ctx,
      source.image,
      source.image.naturalWidth,
      source.image.naturalHeight,
      innerX,
      innerY,
      innerWidth,
      innerHeight,
    );
    ctx.restore();

    if (style === "browser") {
      ["#ff6058", "#ffbd2e", "#28ca42"].forEach((color, index) => {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x + 24 + index * 19, y + 18, 5.5, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = "#8b8b96";
      ctx.font = "600 12px Inter, Arial, sans-serif";
      ctx.fillText("app.toolpika.com", x + 88, y + 22);
    }

    if (style === "polaroid") {
      ctx.fillStyle = "#5e6070";
      ctx.font = "italic 18px Georgia, serif";
      ctx.textAlign = "center";
      ctx.fillText("toolpika · moment", width / 2, y + boxHeight - 18);
      ctx.textAlign = "left";
    }

    if (style === "clean") {
      ctx.strokeStyle = "rgba(23,24,28,.08)";
      ctx.lineWidth = 1;
      roundRectPath(ctx, x + 0.5, y + 0.5, boxWidth - 1, boxHeight - 1, frameRadius);
      ctx.stroke();
    }
  }, [source, style, padding, radius, shadow, backdrop, customColor, useCustom]);

  const reset = () => {
    studio.clear();
    setStyle("browser");
    setPadding(24);
    setRadius(12);
    setShadow("soft");
    setBackdrop(BACKDROPS[0].value);
    setCustomColor("#eef2ff");
    setUseCustom(false);
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    void downloadCanvas(canvas, `${baseName(source.file.name)}-framed.png`, "image/png");
  };

  return (
    <ToolShell
      slug="image-frame-mockup"
      title={tw("image-frame-mockup.title")}
      icon="Frame"
      sampleLabel={tw("image-frame-mockup.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("image-frame-mockup.privacyRibbon")}
      input={
        <ToolPane
          id="frame-stage-title"
          title="Mockup preview"
          actions={<ToolBadge tone="accent">{style}</ToolBadge>}
        >
          <StudioInput controller={studio} />
          <StudioStage>
            {!source ? (
              <StudioDrop
                controller={studio}
                title={t("dropImageHere")}
                hint="Drop a screenshot, browse for one, or press Ctrl+V to paste"
              />
            ) : (
              <canvas ref={canvasRef} className="max-w-full max-h-full object-contain" aria-label="Framed mockup preview" />
            )}
          </StudioStage>
          <ImageMeta parts={source ? [
            { name: source.file.name },
            `${source.image.naturalWidth} × ${source.image.naturalHeight}`,
            formatBytes(source.file.size),
            "→",
            "1200 px mockup",
          ] : []} />
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane id="frame-controls-title" title="">
          <StudioControlRail
            footer={
              <StudioDownload label={t("download")} disabled={!source} onClick={handleDownload} />
            }
          >
            <StudioSegments label="Frame style" value={style} options={STYLE_OPTIONS} onChange={setStyle} />
            <StudioSlider
              label="Padding"
              value={padding}
              min={0}
              max={60}
              unit="px"
              onChange={(value) => setPadding(clamp(value, 0, 60))}
            />
            <StudioSlider
              label="Corner radius"
              value={radius}
              min={0}
              max={40}
              unit="px"
              onChange={(value) => setRadius(clamp(value, 0, 40))}
            />
            <StudioSegments label="Drop shadow" value={shadow} options={SHADOW_OPTIONS} onChange={setShadow} />

            <StudioPills
              label="Backdrop gradient"
              value={useCustom ? "custom" : backdrop}
              options={[
                ...BACKDROPS.map((item) => ({ value: item.value, label: item.label })),
                { value: "custom", label: "Solid" },
              ]}
              onChange={(value) => {
                if (value === "custom") {
                  setUseCustom(true);
                  return;
                }
                setUseCustom(false);
                setBackdrop(value);
              }}
            />

            {useCustom ? (
              <ColorPopover label="Backdrop colour" value={customColor} onChange={setCustomColor} />
            ) : null}

            <p className="tp-tool-hint">
              The browser frame adds a title bar, the Polaroid frame adds a caption strip, and the shadow
              elevation is baked into the exported PNG.
            </p>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
