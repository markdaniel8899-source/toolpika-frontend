"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  StudioCompareStage,
  StudioControlRail,
  StudioDownload,
  StudioDrop,
  StudioInput,
  StudioPills,
  StudioStage,
  type StudioCompareMode,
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
  applyMatrix,
  COLOR_MATRICES,
  describeVision,
  simulatePixels,
  VISION_PRESETS,
  type VisionType,
} from "./color-blindness-simulator.logic";

export default function ColorBlindnessSimulator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({
    id: "color-blindness-simulator-file",
    sample: "photo",
    accept: "image/png,image/jpeg,image/webp,image/gif,image/avif,.png",
  });
  const source = studio.source;

  const [vision, setVision] = useState<VisionType>("deuteranopia");
  const [mode, setMode] = useState<StudioCompareMode>("split");
  const [simulatedUrl, setSimulatedUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const size = useMemo(
    () => ({
      width: source ? Math.max(1, source.image.naturalWidth) : 0,
      height: source ? Math.max(1, source.image.naturalHeight) : 0,
    }),
    [source],
  );

  /** Paints the picture and pushes every pixel through the colour matrix. */
  const renderSimulated = useCallback(
    async (input: StudioSource, width: number, height: number, type: VisionType) => {
      const canvas = newCanvas(width, height);
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(input.image, 0, 0, width, height);
      const image = ctx.getImageData(0, 0, width, height);
      image.data.set(simulatePixels(image.data, COLOR_MATRICES[type]));
      ctx.putImageData(image, 0, 0);
      return canvas;
    },
    [],
  );

  useEffect(() => {
    if (!source || size.width < 1 || size.height < 1) {
      setSimulatedUrl("");
      return;
    }
    let cancelled = false;
    setBusy(true);

    void (async () => {
      const rendered = await renderSimulated(source, size.width, size.height, vision);
      if (cancelled || !rendered) return;
      const blob = await new Promise<Blob | null>((resolve) =>
        rendered.toBlob(resolve, "image/png"),
      );
      if (cancelled || !blob) return;
      const url = URL.createObjectURL(blob);
      setSimulatedUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return url;
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [source, size.width, size.height, vision, renderSimulated]);

  useEffect(() => {
    return () => {
      if (simulatedUrl) URL.revokeObjectURL(simulatedUrl);
    };
  }, [simulatedUrl]);

  const reset = () => {
    studio.clear();
    setVision("deuteranopia");
    setMode("split");
    setSimulatedUrl("");
  };

  const handleDownload = async () => {
    if (!source || size.width < 1) return;
    const rendered = await renderSimulated(source, size.width, size.height, vision);
    if (!rendered) return;
    await downloadCanvas(rendered, `${baseName(source.file.name)}-simulated.png`, "image/png");
  };

  /** A quick colour test so the effect is visible even on a grey picture. */
  const swatch = useMemo(() => {
    const matrix = COLOR_MATRICES[vision];
    const [r, g, b] = applyMatrix(matrix, 220, 40, 60);
    return `rgb(${r}, ${g}, ${b})`;
  }, [vision]);

  return (
    <ToolShell
      slug="color-blindness-simulator"
      title={tw("color-blindness-simulator.title")}
      icon="ScanEye"
      sampleLabel={tw("color-blindness-simulator.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("color-blindness-simulator.privacyRibbon")}
      input={
        <ToolPane id="color-blindness-simulator-stage-title" title={t("preview")}>
          <StudioInput controller={studio} />
          {!source ? (
            <StudioStage>
              <StudioDrop
                controller={studio}
                title={t("dropImageHere")}
                hint={tw("color-blindness-simulator.dropHint")}
              />
            </StudioStage>
          ) : (
            <StudioCompareStage
              originalSrc={source.url}
              mode={mode}
              onModeChange={setMode}
              originalLabel={tw("color-blindness-simulator.originalLabel")}
              editedLabel={tw("color-blindness-simulator.simulatedLabel")}
            >
              {simulatedUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={simulatedUrl} alt={tw("color-blindness-simulator.simulatedLabel")} />
              ) : null}
            </StudioCompareStage>
          )}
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
              <span
                aria-hidden="true"
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 5,
                  background: swatch,
                  border: "1px solid var(--border)",
                }}
              />
              <span className="tp-tool-hint">
                {tw("color-blindness-simulator.swatchLabel")}: {swatch}
              </span>
            </div>
          ) : null}
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane id="color-blindness-simulator-controls-title" title="">
          <StudioControlRail
            footer={
              <StudioDownload
                label={t("download")}
                disabled={!source || !simulatedUrl}
                onClick={() => void handleDownload()}
              />
            }
          >
            <StudioPills
              label={tw("color-blindness-simulator.visionLabel")}
              value={vision}
              options={VISION_PRESETS.map((preset) => ({ value: preset.id, label: preset.label }))}
              onChange={(next) => setVision(next as VisionType)}
            />
            <p className="tp-tool-hint">{describeVision(vision)}</p>
            <p className="tp-tool-hint">
              {tw("color-blindness-simulator.prevalenceLabel")}:{" "}
              {VISION_PRESETS.find((preset) => preset.id === vision)?.prevalence}
            </p>
            {busy ? <p className="tp-tool-hint">{tw("color-blindness-simulator.working")}</p> : null}
            <p className="tp-tool-hint">{tw("color-blindness-simulator.methodNote")}</p>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
