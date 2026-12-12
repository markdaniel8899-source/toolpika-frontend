"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolBadge, ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  StudioDownload,
  StudioDrop,
  StudioImage,
  StudioInput,
  StudioNumber,
  StudioSegments,
  StudioSlider,
  StudioStage,
  useFittedCanvas,
  useStudioSource,
StudioControlRail,
} from "./image-studio-ui";
import {
  baseName,
  canvasBytes,
  clamp,
  downloadBlob,
  downloadCanvas,
  extensionFor,
  formatBytes,
  makeZip,
  newCanvas,
  type ZipEntry,
} from "./image-studio-utils";

type SplitMode = "carousel" | "vertical" | "grid";
type OutputFormat = "png" | "jpg";

const MODE_OPTIONS: { value: SplitMode; label: string }[] = [
  { value: "carousel", label: "Horizontal carousel" },
  { value: "vertical", label: "Vertical strip" },
  { value: "grid", label: "Grid" },
];

const OUTPUT_OPTIONS: { value: OutputFormat; label: string }[] = [
  { value: "png", label: "PNG" },
  { value: "jpg", label: "JPG" },
];

interface SliceBounds {
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

function computeBounds(
  sourceWidth: number,
  sourceHeight: number,
  columns: number,
  rows: number,
): SliceBounds[] {
  const bounds: SliceBounds[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x0 = Math.round((column * sourceWidth) / columns);
      const x1 = Math.round(((column + 1) * sourceWidth) / columns);
      const y0 = Math.round((row * sourceHeight) / rows);
      const y1 = Math.round(((row + 1) * sourceHeight) / rows);
      bounds.push({
        index: bounds.length,
        x: x0,
        y: y0,
        width: Math.max(1, x1 - x0),
        height: Math.max(1, y1 - y0),
      });
    }
  }
  return bounds;
}

export default function ImageGridSplitter() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({ id: "image-grid-splitter-file", sample: "raster" });
  const source = studio.source;

  const [mode, setMode] = useState<SplitMode>("carousel");
  const [columns, setColumns] = useState(3);
  const [rows, setRows] = useState(3);
  const [output, setOutput] = useState<OutputFormat>("png");
  const [quality, setQuality] = useState(92);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeColumns = mode === "vertical" ? 1 : columns;
  const activeRows = mode === "carousel" ? 1 : rows;
  const mime = output === "png" ? "image/png" : "image/jpeg";

  const sourceWidth = source?.image.naturalWidth ?? 0;
  const sourceHeight = source?.image.naturalHeight ?? 0;

  const bounds = useMemo(
    () => computeBounds(sourceWidth, sourceHeight, activeColumns, activeRows),
    [sourceWidth, sourceHeight, activeColumns, activeRows],
  );

  const signature = `${source?.url ?? "none"}-${mode}-${activeColumns}-${activeRows}`;

  useFittedCanvas(canvasRef, signature);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) {
      setThumbs([]);
      return;
    }
    const width = source.image.naturalWidth;
    const height = source.image.naturalHeight;
    if (!width || !height) return;

    const scale = Math.min(1, 1600 / Math.max(width, height));
    const previewWidth = Math.max(1, Math.round(width * scale));
    const previewHeight = Math.max(1, Math.round(height * scale));
    canvas.width = previewWidth;
    canvas.height = previewHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, previewWidth, previewHeight);
    ctx.drawImage(source.image, 0, 0, previewWidth, previewHeight);

    const current = computeBounds(width, height, activeColumns, activeRows);

    ctx.save();
    ctx.strokeStyle = "#5b4bff";
    ctx.lineWidth = Math.max(1.5, previewWidth / 520);
    ctx.setLineDash([
      Math.max(8, previewWidth / 55),
      Math.max(6, previewWidth / 85),
    ]);
    for (const bound of current) {
      if (bound.x > 0) {
        ctx.beginPath();
        ctx.moveTo(bound.x * scale, 0);
        ctx.lineTo(bound.x * scale, previewHeight);
        ctx.stroke();
      }
      if (bound.y > 0) {
        ctx.beginPath();
        ctx.moveTo(0, bound.y * scale);
        ctx.lineTo(previewWidth, bound.y * scale);
        ctx.stroke();
      }
    }
    ctx.restore();

    ctx.save();
    const badgeSize = Math.max(16, Math.round(previewWidth / 42));
    ctx.font = `800 ${Math.round(badgeSize * 0.62)}px Inter, Arial, sans-serif`;
    ctx.textBaseline = "middle";
    for (const bound of current) {
      const x = bound.x * scale + badgeSize * 0.28;
      const y = bound.y * scale + badgeSize * 0.28;
      ctx.fillStyle = "rgba(23,24,28,.78)";
      ctx.beginPath();
      ctx.arc(x + badgeSize * 0.32, y + badgeSize * 0.28, badgeSize * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.fillText(String(bound.index + 1), x + badgeSize * 0.32, y + badgeSize * 0.3);
    }
    ctx.restore();

    const nextThumbs: string[] = [];
    for (const bound of current) {
      const thumbWidth = 132;
      const thumbHeight = Math.max(1, Math.round((thumbWidth * bound.height) / bound.width));
      const thumb = newCanvas(thumbWidth, thumbHeight);
      const thumbCtx = thumb.getContext("2d");
      if (!thumbCtx) {
        nextThumbs.push("");
        continue;
      }
      thumbCtx.drawImage(
        source.image,
        bound.x,
        bound.y,
        bound.width,
        bound.height,
        0,
        0,
        thumbWidth,
        thumbHeight,
      );
      nextThumbs.push(thumb.toDataURL("image/png"));
    }
    setThumbs(nextThumbs);
  }, [source, activeColumns, activeRows]);

  const sliceSize = bounds[0]
    ? `${bounds[0].width} × ${bounds[0].height}`
    : "—";

  const reset = () => {
    studio.clear();
    setMode("carousel");
    setColumns(3);
    setRows(3);
    setOutput("png");
    setQuality(92);
    setThumbs([]);
  };

  const drawSlice = (bound: SliceBounds) => {
    const canvas = newCanvas(bound.width, bound.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    if (output === "jpg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, bound.width, bound.height);
    }
    ctx.drawImage(
      source?.image as CanvasImageSource,
      bound.x,
      bound.y,
      bound.width,
      bound.height,
      0,
      0,
      bound.width,
      bound.height,
    );
    return canvas;
  };

  const downloadSlice = async (bound: SliceBounds) => {
    if (!source) return;
    const canvas = drawSlice(bound);
    if (!canvas) return;
    const extension = extensionFor(mime);
    await downloadCanvas(
      canvas,
      `${baseName(source.file.name)}-slice-${String(bound.index + 1).padStart(2, "0")}.${extension}`,
      mime,
      quality,
    );
  };

  const downloadZip = async () => {
    if (!source || bounds.length === 0) return;
    setBusy(true);
    try {
      const entries: ZipEntry[] = [];
      const extension = extensionFor(mime);
      for (const bound of bounds) {
        const canvas = drawSlice(bound);
        if (!canvas) continue;
        entries.push({
          name: `${baseName(source.file.name)}-slice-${String(bound.index + 1).padStart(2, "0")}.${extension}`,
          data: await canvasBytes(canvas, mime, quality),
        });
      }
      if (entries.length > 0) {
        downloadBlob(makeZip(entries), `${baseName(source.file.name)}-slices.zip`);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <ToolShell
      slug="image-grid-splitter"
      title={tw("image-grid-splitter.title")}
      icon="Grid2X2"
      sampleLabel={tw("image-grid-splitter.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={reset}
      bodyClassName="tp-image-body--6-6"
      ribbonNote={tw("image-grid-splitter.privacyRibbon")}
      input={
        <ToolPane
          id="grid-splitter-stage-title"
          title="Slice preview"
          actions={
            <ToolBadge tone={source ? "accent" : "neutral"}>
              {!source ? t("noImage") : `${bounds.length} slice${bounds.length === 1 ? "" : "s"}`}
            </ToolBadge>
          }
        >
          <StudioInput controller={studio} />
          <StudioStage>
            {!source ? (
              <StudioDrop
                controller={studio}
                title={t("dropImageHere")}
                hint="Drop a long banner or grid artwork, browse for one, or press Ctrl+V to paste"
                badge="PNG · JPG · WebP"
              />
            ) : (
              <canvas ref={canvasRef} className="max-w-full max-h-full object-contain" aria-label="Image with dashed cut guides" />
            )}
          </StudioStage>
          <ImageMeta parts={source ? [
            { name: source.file.name },
            `${sourceWidth} × ${sourceHeight}`,
            formatBytes(source.file.size),
            "→",
            `${bounds.length} × ${sliceSize}`,
          ] : []} />
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane id="grid-splitter-controls-title" title="">
          <StudioControlRail
            footer={
              <StudioDownload
                label={busy ? "Preparing ZIP…" : "Download all slices (ZIP)"}
                disabled={!source || bounds.length === 0 || busy}
                onClick={() => void downloadZip()}
              />
            }
          >
            <StudioSegments label="Cut mode" value={mode} options={MODE_OPTIONS} onChange={setMode} />

            {mode !== "vertical" ? (
              <StudioNumber
                label={mode === "carousel" ? "Carousel slides" : "Columns"}
                value={columns}
                onChange={(value) => setColumns(clamp(Math.round(value), 1, 12))}
                suffix=""
                min={1}
                max={12}
              />
            ) : null}

            {mode !== "carousel" ? (
              <StudioNumber
                label={mode === "vertical" ? "Stacked panels" : "Rows"}
                value={rows}
                onChange={(value) => setRows(clamp(Math.round(value), 1, 12))}
                suffix=""
                min={1}
                max={12}
              />
            ) : null}

            <StudioSegments label={t("format")} value={output} options={OUTPUT_OPTIONS} onChange={setOutput} />
            {output === "jpg" ? (
              <StudioSlider label={t("quality")} value={quality} min={40} max={100} unit="%" onChange={setQuality} />
            ) : null}

            {thumbs.length > 0 ? (
              <>
                <span className="tp-tool-label">Slices · click one to download it</span>
                <div className="tp-studio-strip" role="group" aria-label="Sliced preview">
                  {thumbs.map((thumb, index) => (
                    <button
                      key={index}
                      type="button"
                      aria-label={`Download slice ${index + 1}`}
                      onClick={() => {
                        const bound = bounds[index];
                        if (bound) void downloadSlice(bound);
                      }}
                    >
                      <StudioImage src={thumb} alt="" />
                      <span className="tp-studio-strip-meta">#{index + 1}</span>
                    </button>
                  ))}
                </div>
              </>
            ) : null}

            <p className="tp-tool-hint">
              Cuts are computed from the source pixels, so every slice keeps full-resolution detail. The dashed
              guides on the preview show exactly where the browser will cut.
            </p>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
