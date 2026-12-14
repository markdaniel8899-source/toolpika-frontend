"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolBadge, ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  StudioControlRail,
  StudioDownload,
  StudioDrop,
  StudioInput,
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
  compareSizes,
  DEFAULT_WEBP_MODE,
  DEFAULT_WEBP_QUALITY,
  describeMode,
  formatSaved,
  qualityForMode,
  type WebpMode,
} from "./png-to-webp.logic";

const MODE_OPTIONS: { value: WebpMode; label: string }[] = [
  { value: "lossy", label: "Lossy" },
  { value: "lossless", label: "Lossless" },
];

export default function PngToWebp() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({
    id: "png-to-webp-file",
    sample: "photo",
    accept: "image/png,image/jpeg,image/webp,image/gif,image/avif,.png",
  });
  const source = studio.source;

  const [mode, setMode] = useState<WebpMode>(DEFAULT_WEBP_MODE);
  const [quality, setQuality] = useState(DEFAULT_WEBP_QUALITY);
  const [outputBytes, setOutputBytes] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const size = useMemo(
    () => ({
      width: source ? Math.max(1, source.image.naturalWidth) : 0,
      height: source ? Math.max(1, source.image.naturalHeight) : 0,
    }),
    [source],
  );

  useFittedCanvas(canvasRef, `${size.width}x${size.height}-${mode}`);

  const renderCanvas = useCallback(
    async (input: StudioSource, width: number, height: number) => {
      const canvas = newCanvas(width, height);
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(input.image, 0, 0, width, height);
      return canvas;
    },
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source || size.width < 1 || size.height < 1) return;
    let cancelled = false;

    void (async () => {
      const rendered = await renderCanvas(source, size.width, size.height);
      if (cancelled || !rendered) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      canvas.width = rendered.width;
      canvas.height = rendered.height;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(rendered, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) =>
        rendered.toBlob(resolve, "image/webp", qualityForMode(mode, quality)),
      );
      if (!cancelled) setOutputBytes(blob ? blob.size : 0);
    })();

    return () => {
      cancelled = true;
    };
  }, [source, size.width, size.height, mode, quality, renderCanvas]);

  const comparison = useMemo(
    () => compareSizes(source ? source.file.size : 0, outputBytes),
    [source, outputBytes],
  );

  const reset = () => {
    studio.clear();
    setMode(DEFAULT_WEBP_MODE);
    setQuality(DEFAULT_WEBP_QUALITY);
    setOutputBytes(0);
  };

  const handleDownload = async () => {
    if (!source || size.width < 1 || size.height < 1) return;
    const rendered = await renderCanvas(source, size.width, size.height);
    if (!rendered) return;
    await downloadCanvas(
      rendered,
      `${baseName(source.file.name)}.webp`,
      "image/webp",
      qualityForMode(mode, quality),
    );
  };

  return (
    <ToolShell
      slug="png-to-webp"
      title={tw("png-to-webp.title")}
      icon="FileImage"
      sampleLabel={tw("png-to-webp.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("png-to-webp.privacyRibbon")}
      input={
        <ToolPane id="png-to-webp-stage-title" title={t("preview")}>
          <StudioInput controller={studio} />
          <StudioStage>
            {!source ? (
              <StudioDrop
                controller={studio}
                title={t("dropImageHere")}
                hint={tw("png-to-webp.dropHint")}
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
                {tw("png-to-webp.beforeLabel")}: {formatBytes(comparison.beforeBytes)}
              </ToolBadge>
              <ToolBadge tone="neutral">
                {tw("png-to-webp.afterLabel")}: {formatBytes(comparison.afterBytes)}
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
        <ToolPane id="png-to-webp-controls-title" title="">
          <StudioControlRail
            footer={
              <StudioDownload
                label={t("download")}
                disabled={!source || size.width < 1}
                onClick={() => void handleDownload()}
              />
            }
          >
            <StudioSegments
              label={tw("png-to-webp.modeLabel")}
              value={mode}
              options={MODE_OPTIONS}
              onChange={setMode}
            />
            <StudioSlider
              label={t("quality")}
              value={quality}
              min={1}
              max={100}
              unit="%"
              onChange={setQuality}
              disabled={mode === "lossless"}
            />
            <p className="tp-tool-hint">{describeMode(mode, quality)}</p>
            <p className="tp-tool-hint">{tw("png-to-webp.alphaHint")}</p>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
