"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolBadge, ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  StudioDownload,
  StudioDrop,
  StudioInput,
  StudioPills,
  StudioSegments,
  StudioSlider,
  StudioStage,
  StudioControlRail,
  StudioCompareStage,
  useStudioSource,
  type StudioCompareMode,
} from "./image-studio-ui";
import {
  baseName,
  downloadCanvas,
  formatBytes,
  newCanvas,
  unsharp,
} from "./image-studio-utils";

type Scale = "2" | "4";
type Mode = "photo" | "illustration";

const SCALE_OPTIONS: { value: Scale; label: string }[] = [
  { value: "2", label: "2× HD" },
  { value: "4", label: "4× Ultra" },
];

const MODE_OPTIONS: { value: Mode; label: string }[] = [
  { value: "photo", label: "Photo Smooth" },
  { value: "illustration", label: "Illustration / UI Crisp" },
];

export default function ImageUpscaler() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({ id: "image-upscaler-file", sample: "photo" });
  const source = studio.source;

  const [scale, setScale] = useState<Scale>("2");
  const [mode, setMode] = useState<Mode>("photo");
  const [sharpness, setSharpness] = useState(20);
  const [rendered, setRendered] = useState<{ url: string; signature: string } | null>(null);
  const [compareMode, setCompareMode] = useState<StudioCompareMode>("split");
  const exportRef = useRef<HTMLCanvasElement | null>(null);

  const factor = scale === "4" ? 4 : 2;
  const signature = `${source?.url ?? "none"}-${factor}-${mode}-${sharpness}`;

  useEffect(() => {
    if (!source) return;
    const width = Math.max(1, Math.round(source.image.naturalWidth * factor));
    const height = Math.max(1, Math.round(source.image.naturalHeight * factor));
    if (width * height > 40_000_000) return;
    const timer = setTimeout(() => {
      const canvas = newCanvas(width, height);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      if (mode === "illustration") {
        ctx.filter = "contrast(1.08) saturate(1.18) brightness(1.02)";
      } else {
        ctx.filter = "contrast(1.04) saturate(1.08) brightness(1.02)";
      }
      ctx.drawImage(source.image, 0, 0, width, height);
      ctx.filter = "none";
      unsharp(ctx, width, height, sharpness);
      exportRef.current = canvas;
      setRendered({ url: canvas.toDataURL("image/png"), signature });
    }, 60);
    return () => clearTimeout(timer);
  }, [source, factor, mode, sharpness, signature]);

  // The rendered result is only valid for the exact source and settings that
  // produced it, so a stale preview is never shown.
  const afterUrl = rendered && rendered.signature === signature ? rendered.url : "";
  const busy = Boolean(source) && !afterUrl;
  const tooLarge = source
    ? Math.round(source.image.naturalWidth * factor) * Math.round(source.image.naturalHeight * factor) > 40_000_000
    : false;

  const dimensions = useMemo(() => {
    if (!source) return "—";
    return `${Math.round(source.image.naturalWidth * factor)} × ${Math.round(source.image.naturalHeight * factor)}`;
  }, [source, factor]);

  const reset = () => {
    studio.clear();
    setScale("2");
    setMode("photo");
    setSharpness(20);
    setRendered(null);
    setCompareMode("split");
  };

  const handleDownload = () => {
    const canvas = exportRef.current;
    if (!canvas || !source) return;
    void downloadCanvas(canvas, `${baseName(source.file.name)}-upscaled-${factor}x.png`, "image/png");
  };

  return (
    <ToolShell
      slug="image-upscaler"
      title={tw("image-upscaler.title")}
      icon="Expand"
      sampleLabel={tw("image-upscaler.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("image-upscaler.privacyRibbon")}
      input={
        <ToolPane
          id="upscaler-stage-title"
          title="Upscaled preview"
          actions={<ToolBadge tone="accent">{dimensions}</ToolBadge>}
        >
          <StudioInput controller={studio} />
          {!source ? (
            <StudioStage>
              <StudioDrop
                controller={studio}
                title={t("dropImageHere")}
                hint="Drop a photo, browse for one, or press Ctrl+V to paste"
              />
            </StudioStage>
          ) : (
            <StudioCompareStage
              originalSrc={source.url}
              mode={compareMode}
              onModeChange={setCompareMode}
              originalLabel="Original"
              editedLabel="Upscaled"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={afterUrl || source.url} alt="Upscaled preview" className="max-w-full max-h-full object-contain" />
            </StudioCompareStage>
          )}
          <ImageMeta parts={source ? [
            { name: source.file.name },
            `${source.image.naturalWidth} × ${source.image.naturalHeight}`,
            formatBytes(source.file.size),
            "→",
            dimensions,
            busy ? "rendering…" : tooLarge ? "too large" : "ready",
          ] : []} />
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
          {tooLarge ? (
            <p className="tp-tool-error" role="alert">
              This image is too large to upscale at {factor}×. Use a smaller source or pick 2×.
            </p>
          ) : null}
        </ToolPane>
      }
      result={
        <ToolPane id="upscaler-controls-title" title="">
          <StudioControlRail
            footer={
              <StudioDownload
                label={t("download")}
                disabled={!source || !afterUrl || tooLarge}
                onClick={handleDownload}
              />
            }
          >
            <StudioSegments label="Scale factor" value={scale} options={SCALE_OPTIONS} onChange={setScale} />
            <StudioSegments label="Enhancement mode" value={mode} options={MODE_OPTIONS} onChange={setMode} />
            <StudioSlider
              label="Sharpness"
              value={sharpness}
              min={0}
              max={100}
              unit="%"
              onChange={setSharpness}
            />
            <p className="tp-tool-hint">
              Bicubic-style smoothing runs first, then a 3×3 unsharp mask adds edge contrast. 4× on a large
              photo uses a lot of memory, so the canvas is capped at 40 megapixels.
            </p>

            <StudioPills
              label="Quick setting"
              value={`${factor}-${sharpness}`}
              options={[
                { value: "2-0", label: "2× plain" },
                { value: "2-40", label: "2× crisp" },
                { value: "4-60", label: "4× crisp" },
              ]}
              onChange={(value) => {
                const [nextScale, nextSharp] = value.split("-");
                setScale(nextScale === "4" ? "4" : "2");
                setSharpness(Number(nextSharp) || 0);
              }}
            />
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
