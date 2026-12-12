"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolBadge, ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta, ImagePill } from "../image-workspace-ui";
import {
  useStudioSource,
  StudioInput,
  StudioDrop,
  StudioStage,
  StudioSlider,
  StudioDownload,
  StudioFormatToggle,
  useFittedCanvas,
StudioControlRail,
} from "./image-studio-ui";
import {
  clamp,
  formatBytes,
  baseName,
  saveStudioCanvas,
  type StudioOutputFormat,
} from "./image-studio-utils";

export default function ImageRotateFlip() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({ id: "image-rotate-flip-file", sample: "photo" });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [turns, setTurns] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [angle, setAngle] = useState(0);
  const [format, setFormat] = useState<StudioOutputFormat>("png");

  const source = studio.source;
  const sourceWidth = source?.image.naturalWidth ?? 0;
  const sourceHeight = source?.image.naturalHeight ?? 0;

  const quarterTurns = ((turns % 4) + 4) % 4;
  const swapped = quarterTurns % 2 === 1;
  const baseWidth = swapped ? sourceHeight : sourceWidth;
  const baseHeight = swapped ? sourceWidth : sourceHeight;

  const radians = (angle * Math.PI) / 180;
  const sin = Math.abs(Math.sin(radians));
  const cos = Math.abs(Math.cos(radians));
  const boundWidth = baseWidth * cos + baseHeight * sin;
  const boundHeight = baseWidth * sin + baseHeight * cos;
  const doubleSin = Math.abs(Math.sin(2 * radians));
  const inscribed = Math.min(
    baseWidth / Math.max(1, baseWidth + baseHeight * doubleSin),
    baseHeight / Math.max(1, baseHeight + baseWidth * doubleSin),
  );
  const safety = angle === 0 ? 1 : 1 - 0.1 * (Math.abs(angle) / 45);
  const crop = clamp(inscribed * safety, 0.1, 1);
  const outWidth = Math.max(1, Math.round(boundWidth * crop));
  const outHeight = Math.max(1, Math.round(boundHeight * crop));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source || !sourceWidth || !sourceHeight) return;

    canvas.width = outWidth;
    canvas.height = outHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, outWidth, outHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.save();
    ctx.translate(outWidth / 2, outHeight / 2);
    ctx.rotate(radians + (quarterTurns * Math.PI) / 2);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(source.image, -sourceWidth / 2, -sourceHeight / 2, sourceWidth, sourceHeight);
    ctx.restore();
  }, [source, sourceWidth, sourceHeight, outWidth, outHeight, radians, quarterTurns, flipH, flipV]);

  const signature = source
    ? `${source.url}:${sourceWidth}x${sourceHeight}:${quarterTurns}:${flipH}:${flipV}:${angle}`
    : "empty";
  useFittedCanvas(canvasRef, signature);

  const resetOrientation = () => {
    setTurns(0);
    setFlipH(false);
    setFlipV(false);
    setAngle(0);
  };

  const reset = () => {
    studio.clear();
    resetOrientation();
    setFormat("png");
  };

  const handleDownload = () => {
    if (!studio.source || !canvasRef.current) return;
    void saveStudioCanvas(
      canvasRef.current,
      `${baseName(studio.source.file.name)}-rotated`,
      format,
    );
  };

  return (
    <ToolShell
      slug="image-rotate-flip"
      title={tw("image-rotate-flip.title")}
      icon="RotateCw"
      sampleLabel={tw("image-rotate-flip.trySample")}
      resetLabel={t("clear")}
      onSample={() => { void studio.loadSample(); resetOrientation(); }}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("image-rotate-flip.privacyRibbon")}
      input={
        <ToolPane id="rotate-stage-title" title="Preview">
          <StudioInput controller={studio} />
          <StudioStage>
            {!studio.source ? (
              <StudioDrop controller={studio} title={t("dropImageHere")} hint="Drop, browse or press Ctrl+V to paste" />
            ) : (
              <canvas ref={canvasRef} className="max-w-full max-h-full object-contain" aria-label="Rotated image preview" />
            )}
          </StudioStage>
          <ImageMeta parts={studio.source ? [
            { name: studio.source.file.name },
            `${sourceWidth} × ${sourceHeight}`,
            formatBytes(studio.source.file.size),
            `→ ${outWidth} × ${outHeight}`,
          ] : []} />
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane id="rotate-controls-title" title="" actions={
          <ToolBadge tone="accent">
            {quarterTurns * 90}°{flipH ? " · H" : ""}{flipV ? " · V" : ""}{angle ? ` · ${angle}°` : ""}
          </ToolBadge>
        }>
          <StudioControlRail
            footer={
              <StudioDownload label={t("download")} disabled={!studio.source} onClick={handleDownload} />
            }
          >
            <div className="tp-studio-field">
              <span className="tp-tool-label">Quarter turns</span>
              <div className="tp-image-pills">
                <ImagePill label="90° left" active={false} onClick={() => setTurns((value) => value - 1)} />
                <ImagePill label="90° right" active={false} onClick={() => setTurns((value) => value + 1)} />
              </div>
            </div>
            <div className="tp-studio-field">
              <span className="tp-tool-label">Flip</span>
              <div className="tp-image-pills">
                <ImagePill label="Flip horizontal" active={flipH} onClick={() => setFlipH((value) => !value)} />
                <ImagePill label="Flip vertical" active={flipV} onClick={() => setFlipV((value) => !value)} />
              </div>
            </div>
            <StudioSlider label="Straighten" value={angle} min={-45} max={45} unit="°" onChange={setAngle} />
            <StudioFormatToggle value={format} onChange={setFormat} />
            <p className="tp-tool-hint">Fine angles expand the canvas, then auto-crop with a 0.9 safety margin so corners stay filled.</p>
            <div className="tp-image-pills">
              <ImagePill label="Reset orientation" active={false} onClick={resetOrientation} />
            </div>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
