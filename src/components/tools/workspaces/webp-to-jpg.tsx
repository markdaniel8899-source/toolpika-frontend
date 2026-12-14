"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolBadge, ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  ColorPopover,
  StudioControlRail,
  StudioDownload,
  StudioDrop,
  StudioInput,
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
  compareSizes,
  DEFAULT_BACKGROUND,
  DEFAULT_JPEG_QUALITY,
  formatSaved,
  qualityBand,
} from "./webp-to-jpg.logic";

export default function WebpToJpg() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({
    id: "webp-to-jpg-file",
    sample: "photo",
    accept: "image/webp,image/png,image/gif,image/avif,.webp",
  });
  const source = studio.source;

  const [quality, setQuality] = useState(DEFAULT_JPEG_QUALITY);
  const [background, setBackground] = useState(DEFAULT_BACKGROUND);
  const [outputBytes, setOutputBytes] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const size = useMemo(
    () => ({
      width: source ? Math.max(1, source.image.naturalWidth) : 0,
      height: source ? Math.max(1, source.image.naturalHeight) : 0,
    }),
    [source],
  );

  useFittedCanvas(canvasRef, `${size.width}x${size.height}-${background}`);

  /** Draws the source onto an opaque canvas so the JPG has no black edges. */
  const renderCanvas = useCallback(
    async (input: StudioSource, width: number, height: number, color: string) => {
      const canvas = newCanvas(width, height);
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(input.image, 0, 0, width, height);
      return canvas;
    },
    [],
  );

  // Render the preview and measure the encoded size on every change.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source || size.width < 1 || size.height < 1) return;
    let cancelled = false;

    void (async () => {
      const rendered = await renderCanvas(source, size.width, size.height, background);
      if (cancelled || !rendered) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      canvas.width = rendered.width;
      canvas.height = rendered.height;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(rendered, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) =>
        rendered.toBlob(resolve, "image/jpeg", quality / 100),
      );
      if (!cancelled) setOutputBytes(blob ? blob.size : 0);
    })();

    return () => {
      cancelled = true;
    };
  }, [source, size.width, size.height, background, quality, renderCanvas]);

  const comparison = useMemo(
    () => compareSizes(source ? source.file.size : 0, outputBytes),
    [source, outputBytes],
  );

  const reset = () => {
    studio.clear();
    setQuality(DEFAULT_JPEG_QUALITY);
    setBackground(DEFAULT_BACKGROUND);
    setOutputBytes(0);
  };

  const handleDownload = async () => {
    if (!source || size.width < 1 || size.height < 1) return;
    const rendered = await renderCanvas(source, size.width, size.height, background);
    if (!rendered) return;
    await downloadCanvas(
      rendered,
      `${baseName(source.file.name)}.jpg`,
      "image/jpeg",
      quality / 100,
    );
  };

  return (
    <ToolShell
      slug="webp-to-jpg"
      title={tw("webp-to-jpg.title")}
      icon="FileImage"
      sampleLabel={tw("webp-to-jpg.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("webp-to-jpg.privacyRibbon")}
      input={
        <ToolPane id="webp-to-jpg-stage-title" title={t("preview")}>
          <StudioInput controller={studio} />
          <StudioStage>
            {!source ? (
              <StudioDrop
                controller={studio}
                title={t("dropImageHere")}
                hint={tw("webp-to-jpg.dropHint")}
              />
            ) : (
              <canvas
                ref={canvasRef}
                width={Math.max(1, size.width)}
                height={Math.max(1, size.height)}
                className="max-w-full max-h-full object-contain"
              />
            )}
          </StudioStage>
          <ImageMeta
            parts={
              source
                ? [
                    { name: source.file.name },
                    `${size.width} × ${size.height}`,
                    formatBytes(source.file.size),
                  ]
                : []
            }
          />
          {source ? (
            <div className="flex flex-wrap items-center gap-2" style={{ marginTop: 10 }}>
              <ToolBadge tone="neutral">
                {tw("webp-to-jpg.beforeLabel")}: {formatBytes(comparison.beforeBytes)}
              </ToolBadge>
              <ToolBadge tone="neutral">
                {tw("webp-to-jpg.afterLabel")}: {formatBytes(comparison.afterBytes)}
              </ToolBadge>
              <ToolBadge tone={comparison.smaller ? "success" : "warning"}>
                {formatSaved(comparison)}
              </ToolBadge>
            </div>
          ) : null}
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane id="webp-to-jpg-controls-title" title="">
          <StudioControlRail
            footer={
              <StudioDownload
                label={t("download")}
                disabled={!source || size.width < 1}
                onClick={() => void handleDownload()}
              />
            }
          >
            <StudioSlider
              label={t("quality")}
              value={quality}
              min={10}
              max={100}
              unit="%"
              onChange={setQuality}
            />
            <p className="tp-tool-hint">
              {tw("webp-to-jpg.qualityHint")} {tw(`webp-to-jpg.band.${qualityBand(quality)}`)}
            </p>

            <ColorPopover
              label={tw("webp-to-jpg.backgroundLabel")}
              value={background}
              onChange={setBackground}
              swatches={["#ffffff", "#f5f5f4", "#111827", "#4f46e5", "#e11d48", "#0f766e"]}
            />
            <p className="tp-tool-hint">{tw("webp-to-jpg.backgroundHint")}</p>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
