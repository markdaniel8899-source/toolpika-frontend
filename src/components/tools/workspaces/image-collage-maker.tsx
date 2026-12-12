"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  useStudioSource,
  StudioInput,
  StudioDrop,
  StudioStage,
  StudioSlider,
  StudioPills,
  ColorPopover,
  StudioDownload,
  StudioFormatToggle,
  useFittedCanvas,
StudioControlRail,
} from "./image-studio-ui";
import {
  formatBytes,
  baseName,
  clamp,
  coverCrop,
  drawCover,
  readSource,
  roundRectPath,
  saveStudioCanvas,
  type StudioOutputFormat,
  type StudioSource,
} from "./image-studio-utils";

interface Cell {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Layout {
  value: string;
  label: string;
  cells: Cell[];
}

const LAYOUTS: Layout[] = [
  { value: "2x1", label: "2 × 1", cells: [
    { x: 0, y: 0, w: 0.5, h: 1 }, { x: 0.5, y: 0, w: 0.5, h: 1 },
  ] },
  { value: "1x2", label: "1 × 2", cells: [
    { x: 0, y: 0, w: 1, h: 0.5 }, { x: 0, y: 0.5, w: 1, h: 0.5 },
  ] },
  { value: "2x2", label: "2 × 2", cells: [
    { x: 0, y: 0, w: 0.5, h: 0.5 }, { x: 0.5, y: 0, w: 0.5, h: 0.5 },
    { x: 0, y: 0.5, w: 0.5, h: 0.5 }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
  ] },
  { value: "3x1", label: "3 × 1", cells: [
    { x: 0, y: 0, w: 1 / 3, h: 1 }, { x: 1 / 3, y: 0, w: 1 / 3, h: 1 }, { x: 2 / 3, y: 0, w: 1 / 3, h: 1 },
  ] },
  { value: "3x3", label: "3 × 3", cells: Array.from({ length: 9 }, (_, index) => ({
    x: (index % 3) / 3,
    y: Math.floor(index / 3) / 3,
    w: 1 / 3,
    h: 1 / 3,
  })) },
  { value: "hero", label: "Hero (1 + 2)", cells: [
    { x: 0, y: 0, w: 1, h: 0.5 },
    { x: 0, y: 0.5, w: 0.5, h: 0.5 },
    { x: 0.5, y: 0.5, w: 0.5, h: 0.5 },
  ] },
];

const RATIOS = [
  { value: "1:1", label: "1:1", width: 1600, height: 1600 },
  { value: "4:5", label: "4:5", width: 1080, height: 1350 },
  { value: "16:9", label: "16:9", width: 1600, height: 900 },
];

type FocalPoint = { x: number; y: number };

export default function ImageCollageMaker() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({ id: "image-collage-maker-file", sample: "photo" });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const draggingRef = useRef(false);
  const extraInputRef = useRef<HTMLInputElement | null>(null);
  const extraUrlsRef = useRef<string[]>([]);

  const [layout, setLayout] = useState("2x2");
  const [ratio, setRatio] = useState("16:9");
  const [gap, setGap] = useState(16);
  const [radius, setRadius] = useState(24);
  const [backdrop, setBackdrop] = useState("#ffffff");
  const [format, setFormat] = useState<StudioOutputFormat>("png");
  const [focals, setFocals] = useState<Record<number, FocalPoint>>({});
  const [extras, setExtras] = useState<StudioSource[]>([]);
  const [assignments, setAssignments] = useState<Record<number, number>>({});
  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [photoError, setPhotoError] = useState("");

  const source = studio.source;
  const cells = LAYOUTS.find((item) => item.value === layout)?.cells ?? LAYOUTS[2].cells;
  const selectedRatio = RATIOS.find((item) => item.value === ratio) ?? RATIOS[2];
  const outWidth = selectedRatio.width;
  const outHeight = selectedRatio.height;

  const photos: StudioSource[] = useMemo(
    () => (source ? [source, ...extras] : extras),
    [source, extras],
  );

  useEffect(() => () => {
    extraUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  /** Which photo sits in a cell. Cells fall back to a round-robin order. */
  const photoIndexFor = useCallback((cellIndex: number) => {
    if (!photos.length) return -1;
    const assigned = assignments[cellIndex];
    if (typeof assigned === "number" && assigned >= 0 && assigned < photos.length) return assigned;
    return cellIndex % photos.length;
  }, [photos, assignments]);

  /** Paint the collage. Markers are only drawn for the on-screen preview. */
  const paint = useCallback((ctx: CanvasRenderingContext2D, showMarkers: boolean) => {
    ctx.clearRect(0, 0, outWidth, outHeight);
    ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, outWidth, outHeight);

    cells.forEach((cell, index) => {
      const photo = photos[photoIndexFor(index)];
      if (!photo) return;
      const x = cell.x * outWidth + gap / 2;
      const y = cell.y * outHeight + gap / 2;
      const width = cell.w * outWidth - gap;
      const height = cell.h * outHeight - gap;
      if (width <= 0 || height <= 0) return;
      const focal = focals[index];
      ctx.save();
      roundRectPath(ctx, x, y, width, height, radius);
      ctx.clip();
      drawCover(
        ctx,
        photo.image,
        photo.image.naturalWidth,
        photo.image.naturalHeight,
        x,
        y,
        width,
        height,
        focal,
      );
      ctx.restore();

      if (showMarkers && focal) {
        // The focal point is stored in source coordinates and is kept centred
        // in the cell, so work out where it actually lands in the crop.
        const crop = coverCrop(
          photo.image.naturalWidth,
          photo.image.naturalHeight,
          width,
          height,
        );
        const cropX = clamp(
          focal.x * photo.image.naturalWidth - crop.sw / 2,
          0,
          photo.image.naturalWidth - crop.sw,
        );
        const cropY = clamp(
          focal.y * photo.image.naturalHeight - crop.sh / 2,
          0,
          photo.image.naturalHeight - crop.sh,
        );
        const localX = (focal.x * photo.image.naturalWidth - cropX) / crop.sw;
        const localY = (focal.y * photo.image.naturalHeight - cropY) / crop.sh;
        const markerX = x + localX * width;
        const markerY = y + localY * height;
        ctx.save();
        ctx.strokeStyle = "rgba(99, 102, 241, 0.95)";
        ctx.lineWidth = Math.max(2, outWidth / 400);
        ctx.beginPath();
        ctx.arc(markerX, markerY, Math.max(8, outWidth / 90), 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
        ctx.lineWidth = Math.max(1, outWidth / 700);
        ctx.beginPath();
        ctx.arc(markerX, markerY, Math.max(8, outWidth / 90), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (showMarkers && index === selectedCell) {
        ctx.save();
        ctx.strokeStyle = "rgba(99, 102, 241, 0.95)";
        ctx.lineWidth = Math.max(2, outWidth / 320);
        roundRectPath(ctx, x, y, width, height, radius);
        ctx.stroke();
        ctx.restore();
      }
    });
  }, [photos, cells, outWidth, outHeight, gap, radius, backdrop, focals, selectedCell, photoIndexFor]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = outWidth;
    canvas.height = outHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    paint(ctx, true);
  }, [paint, outWidth, outHeight]);

  const signature = photos.length
    ? `${photos.map((photo) => photo.url).join("|")}:${layout}:${ratio}:${gap}:${radius}:${backdrop}:${JSON.stringify(focals)}:${JSON.stringify(assignments)}`
    : "empty";
  useFittedCanvas(canvasRef, signature);

  /**
   * Map a pointer position on the preview back to the original pixels so the
   * tapped spot becomes the centre of that cell's crop.
   */
  const setFocalFromPointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = (clientX - rect.left) / rect.width;
    const py = (clientY - rect.top) / rect.height;
    if (px < 0 || px > 1 || py < 0 || py > 1) return;

    const index = cells.findIndex(
      (cell) => px >= cell.x && px < cell.x + cell.w && py >= cell.y && py < cell.y + cell.h,
    );
    if (index < 0) return;
    const cell = cells[index];
    const localX = (px - cell.x) / cell.w;
    const localY = (py - cell.y) / cell.h;
    const boxWidth = cell.w * outWidth - gap;
    const boxHeight = cell.h * outHeight - gap;
    if (boxWidth <= 0 || boxHeight <= 0) return;

    const photo = photos[photoIndexFor(index)];
    if (!photo) return;
    const { sx, sy, sw, sh } = coverCrop(
      photo.image.naturalWidth,
      photo.image.naturalHeight,
      boxWidth,
      boxHeight,
    );
    const sourceX = (sx + localX * sw) / photo.image.naturalWidth;
    const sourceY = (sy + localY * sh) / photo.image.naturalHeight;
    setFocals((previous) => ({ ...previous, [index]: { x: sourceX, y: sourceY } }));
  };

  const addPhotos = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setPhotoError("");
    const decoded: StudioSource[] = [];
    for (const file of Array.from(files).slice(0, 12)) {
      try {
        const result = await readSource(file);
        extraUrlsRef.current.push(result.url);
        decoded.push(result);
      } catch {
        setPhotoError(`${file.name} could not be read as an image.`);
      }
    }
    if (decoded.length) setExtras((previous) => [...previous, ...decoded]);
  };

  const removePhoto = (index: number) => {
    const photo = extras[index];
    if (photo) {
      URL.revokeObjectURL(photo.url);
      extraUrlsRef.current = extraUrlsRef.current.filter((url) => url !== photo.url);
    }
    setExtras((previous) => previous.filter((_, position) => position !== index));
    setAssignments((previous) => {
      const next: Record<number, number> = {};
      Object.entries(previous).forEach(([cell, value]) => {
        const adjusted = value > index ? value - 1 : value;
        if (adjusted !== index) next[Number(cell)] = adjusted;
      });
      return next;
    });
  };

  const assignPhoto = (photoIndex: number) => {
    if (selectedCell === null) return;
    setAssignments((previous) => ({ ...previous, [selectedCell]: photoIndex }));
  };

  const fillAll = () => {
    if (!photos.length) return;
    const next: Record<number, number> = {};
    cells.forEach((_, index) => {
      next[index] = index % photos.length;
    });
    setAssignments(next);
  };

  const reset = () => {
    studio.clear();
    extraUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    extraUrlsRef.current = [];
    setExtras([]);
    setAssignments({});
    setSelectedCell(null);
    setFocals({});
    setLayout("2x2");
    setRatio("16:9");
    setGap(16);
    setRadius(24);
    setBackdrop("#ffffff");
    setFormat("png");
  };

  const handleDownload = async () => {
    if (!photos.length || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    // Repaint without the focal markers so they never reach the export.
    if (ctx) paint(ctx, false);
    await saveStudioCanvas(
      canvas,
      `${baseName(photos[0].file.name)}-collage`,
      format,
    );
    if (ctx) paint(ctx, true);
  };

  return (
    <ToolShell
      slug="image-collage-maker"
      title={tw("image-collage-maker.title")}
      icon="LayoutGrid"
      sampleLabel={tw("image-collage-maker.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("image-collage-maker.privacyRibbon")}
      input={
        <ToolPane id="collage-stage-title" title="Preview">
          <StudioInput controller={studio} />
          <StudioStage>
            {!photos.length ? (
              <StudioDrop controller={studio} title={t("dropImageHere")} hint="Drop, browse or press Ctrl+V to paste" />
            ) : (
              <canvas
                ref={canvasRef}
                className="max-w-full max-h-full object-contain"
                aria-label="Collage preview. Click a cell to select it and drag to move its crop."
                onPointerDown={(event) => {
                  draggingRef.current = true;
                  event.currentTarget.setPointerCapture(event.pointerId);
                  const rect = event.currentTarget.getBoundingClientRect();
                  const px = rect.width ? (event.clientX - rect.left) / rect.width : 0;
                  const py = rect.height ? (event.clientY - rect.top) / rect.height : 0;
                  const hit = cells.findIndex(
                    (cell) => px >= cell.x && px < cell.x + cell.w && py >= cell.y && py < cell.y + cell.h,
                  );
                  setSelectedCell(hit >= 0 ? hit : null);
                  setFocalFromPointer(event.clientX, event.clientY);
                }}
                onPointerMove={(event) => {
                  if (!draggingRef.current) return;
                  setFocalFromPointer(event.clientX, event.clientY);
                }}
                onPointerUp={(event) => {
                  draggingRef.current = false;
                  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                    event.currentTarget.releasePointerCapture(event.pointerId);
                  }
                }}
                onPointerCancel={() => {
                  draggingRef.current = false;
                }}
              />
            )}
          </StudioStage>
          <ImageMeta parts={photos.length ? [
            { name: photos[0].file.name },
            `${photos.length} ${photos.length === 1 ? "photo" : "photos"}`,
            `${cells.length} ${cells.length === 1 ? "cell" : "cells"}`,
            `${outWidth} × ${outHeight}`,
            formatBytes(photos[0].file.size),
          ] : []} />
          {studio.error || photoError ? (
            <p className="tp-tool-error" role="alert">{studio.error || photoError}</p>
          ) : null}
        </ToolPane>
      }
      result={
        <ToolPane id="collage-controls-title" title="">
          <StudioControlRail
            footer={
              <StudioDownload label={t("download")} disabled={!photos.length} onClick={() => void handleDownload()} />
            }
          >
            <StudioPills
              label="Layout"
              value={layout}
              options={LAYOUTS.map((item) => ({ value: item.value, label: item.label }))}
              onChange={setLayout}
            />
            <StudioPills
              label="Ratio"
              value={ratio}
              options={RATIOS.map((item) => ({ value: item.value, label: item.label }))}
              onChange={setRatio}
            />

            <div className="tp-studio-field">
              <span className="tp-tool-label">Photos</span>
              <input
                ref={extraInputRef}
                type="file"
                accept="image/*"
                multiple
                className="sr-only"
                onChange={(event) => {
                  void addPhotos(event.target.files);
                  event.target.value = "";
                }}
              />
              <div className="tp-image-pills">
                <button
                  type="button"
                  className="tp-image-pill"
                  onClick={() => extraInputRef.current?.click()}
                >
                  Add photos
                </button>
                <button type="button" className="tp-image-pill" onClick={fillAll} disabled={!photos.length}>
                  Fill all cells
                </button>
              </div>
              {photos.length ? (
                <div className="tp-collage-photos">
                  {photos.map((photo, index) => (
                    <button
                      key={photo.url}
                      type="button"
                      className="tp-collage-photo"
                      aria-pressed={selectedCell !== null && assignments[selectedCell] === index}
                      aria-label={`Use ${photo.file.name} in the selected cell`}
                      onClick={() => assignPhoto(index)}
                      title={photo.file.name}
                    >
                      <span
                        aria-hidden="true"
                        className="tp-collage-photo-thumb"
                        style={{ backgroundImage: `url(${photo.url})` }}
                      />
                      <span className="tp-collage-photo-index" aria-hidden="true">{index + 1}</span>
                      {selectedCell !== null && assignments[selectedCell] === index ? (
                        <span className="tp-collage-photo-tag">Cell {selectedCell + 1}</span>
                      ) : null}
                    </button>
                  ))}
                </div>
              ) : null}
              {extras.length ? (
                <div className="tp-image-pills">
                  {extras.map((photo, index) => (
                    <button
                      key={photo.url}
                      type="button"
                      className="tp-image-pill"
                      onClick={() => removePhoto(index)}
                      aria-label={`Remove ${photo.file.name}`}
                    >
                      Remove {photo.file.name.slice(0, 14)}
                    </button>
                  ))}
                </div>
              ) : null}
              <p className="tp-tool-hint">
                Click a cell in the preview to select it, then choose which photo fills it. Add more
                photos to build a multi-photo collage.
              </p>
            </div>

            <StudioSlider label="Gap" value={gap} min={0} max={80} unit="px" onChange={setGap} />
            <StudioSlider label="Corner radius" value={radius} min={0} max={120} unit="px" onChange={setRadius} />
            <ColorPopover label="Backdrop" value={backdrop} onChange={setBackdrop} />
            <StudioFormatToggle value={format} onChange={setFormat} />
            <div className="tp-image-pills">
              <button
                type="button"
                className="tp-image-pill"
                onClick={() => setFocals({})}
                disabled={Object.keys(focals).length === 0}
              >
                Reset focal points
              </button>
            </div>
            <p className="tp-tool-hint">
              Click or drag inside any cell to move that cell&apos;s crop. The 4:5 ratio exports at
              1080 × 1350, the size Instagram expects for a portrait post.
            </p>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
