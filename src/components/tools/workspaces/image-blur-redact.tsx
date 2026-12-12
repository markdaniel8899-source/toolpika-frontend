"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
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
  StudioDownload,
  StudioControlRail,
  StudioFormatToggle,
  useFittedCanvas,
} from "./image-studio-ui";
import {
  clamp,
  formatBytes,
  baseName,
  saveStudioCanvas,
  type StudioOutputFormat,
} from "./image-studio-utils";

type RedactMode = "blur" | "pixelate";
type SpotShape = "rect" | "circle" | "brush" | "move";

interface Point {
  x: number;
  y: number;
}

interface Spot {
  id: number;
  shape: Exclude<SpotShape, "move">;
  x: number;
  y: number;
  w: number;
  h: number;
  points: Point[];
}

/** The eight resize grips around a selected rectangle or circle. */
type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

interface HandlePlacement {
  id: ResizeHandle;
  /** Anchor inside the selection: 0 = left or top, 1 = right or bottom. */
  fx: number;
  fy: number;
  cursor: string;
}

const HANDLE_PLACEMENTS: HandlePlacement[] = [
  { id: "nw", fx: 0, fy: 0, cursor: "nwse-resize" },
  { id: "n", fx: 0.5, fy: 0, cursor: "ns-resize" },
  { id: "ne", fx: 1, fy: 0, cursor: "nesw-resize" },
  { id: "e", fx: 1, fy: 0.5, cursor: "ew-resize" },
  { id: "se", fx: 1, fy: 1, cursor: "nwse-resize" },
  { id: "s", fx: 0.5, fy: 1, cursor: "ns-resize" },
  { id: "sw", fx: 0, fy: 1, cursor: "nesw-resize" },
  { id: "w", fx: 0, fy: 0.5, cursor: "ew-resize" },
];

/** A shape never shrinks below this many source pixels. */
const MIN_SHAPE_SIZE = 12;

/**
 * Resize a rectangle or circle from one of its grips. The opposite edge stays
 * put and the new size is clamped to the image.
 */
function resizeShape(
  spot: Spot,
  handle: ResizeHandle,
  dx: number,
  dy: number,
  width: number,
  height: number,
): Spot {
  let x = spot.x;
  let y = spot.y;
  let w = spot.w;
  let h = spot.h;
  if (handle.includes("w")) {
    x = clamp(spot.x + dx, 0, spot.x + spot.w - MIN_SHAPE_SIZE);
    w = spot.x + spot.w - x;
  }
  if (handle.includes("e")) {
    w = clamp(spot.w + dx, MIN_SHAPE_SIZE, width - spot.x);
  }
  if (handle.includes("n")) {
    y = clamp(spot.y + dy, 0, spot.y + spot.h - MIN_SHAPE_SIZE);
    h = spot.y + spot.h - y;
  }
  if (handle.includes("s")) {
    h = clamp(spot.h + dy, MIN_SHAPE_SIZE, height - spot.y);
  }
  return { ...spot, x, y, w: Math.max(1, w), h: Math.max(1, h) };
}

const MODE_OPTIONS: { value: RedactMode; label: string }[] = [
  { value: "blur", label: "Blur" },
  { value: "pixelate", label: "Pixelate" },
];

const SHAPE_OPTIONS: { value: SpotShape; label: string }[] = [
  { value: "rect", label: "Rectangle" },
  { value: "circle", label: "Circle" },
  { value: "brush", label: "Brush" },
  { value: "move", label: "Move" },
];

/** Trace the outline of one marked area. */
function traceSpot(ctx: CanvasRenderingContext2D, spot: Spot) {
  ctx.beginPath();
  if (spot.shape === "brush") {
    const points = spot.points.length > 1
      ? spot.points
      : [{ x: spot.x, y: spot.y }, { x: spot.x + Math.max(1, spot.w), y: spot.y + Math.max(1, spot.h) }];
    ctx.moveTo(points[0].x, points[0].y);
    for (let index = 1; index < points.length; index += 1) {
      ctx.lineTo(points[index].x, points[index].y);
    }
    return;
  }
  if (spot.shape === "rect") {
    ctx.rect(spot.x, spot.y, spot.w, spot.h);
    return;
  }
  ctx.ellipse(
    spot.x + spot.w / 2,
    spot.y + spot.h / 2,
    Math.max(1, spot.w / 2),
    Math.max(1, spot.h / 2),
    0,
    0,
    Math.PI * 2,
  );
}

/** Paint every marked area into a white mask. */
function paintMask(ctx: CanvasRenderingContext2D, spots: Spot[], brushSize: number) {
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#ffffff";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const spot of spots) {
    if (spot.shape === "brush") {
      const points = spot.points.length > 1
        ? spot.points
        : [{ x: spot.x, y: spot.y }, { x: spot.x + Math.max(1, spot.w), y: spot.y + Math.max(1, spot.h) }];
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let index = 1; index < points.length; index += 1) {
        ctx.lineTo(points[index].x, points[index].y);
      }
      ctx.lineWidth = brushSize;
      ctx.stroke();
      ctx.beginPath();
      for (const point of points) {
        ctx.moveTo(point.x + brushSize / 2, point.y);
        ctx.arc(point.x, point.y, Math.max(1, brushSize / 2), 0, Math.PI * 2);
      }
      ctx.fill();
      continue;
    }
    ctx.beginPath();
    if (spot.shape === "rect") {
      ctx.rect(spot.x, spot.y, spot.w, spot.h);
    } else {
      ctx.ellipse(
        spot.x + spot.w / 2,
        spot.y + spot.h / 2,
        Math.max(1, spot.w / 2),
        Math.max(1, spot.h / 2),
        0,
        0,
        Math.PI * 2,
      );
    }
    ctx.fill();
  }
}

/**
 * Draw the source with the chosen pixel effect applied inside every marked
 * area. The effect is a real pixel operation - a Gaussian blur or a block
 * mosaic - and the mask keeps it strictly inside the marked shapes.
 */
function renderScene(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  spots: Spot[],
  width: number,
  height: number,
  mode: RedactMode,
  intensity: number,
  brushSize: number,
  selectedId: number | null,
  includeSelection: boolean,
) {
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(image, 0, 0, width, height);
  if (spots.length === 0) return;

  const effect = document.createElement("canvas");
  effect.width = width;
  effect.height = height;
  const effectCtx = effect.getContext("2d");
  if (!effectCtx) return;

  if (mode === "blur") {
    effectCtx.filter = `blur(${clamp(intensity, 1, 80)}px)`;
    effectCtx.drawImage(image, 0, 0, width, height);
    effectCtx.filter = "none";
  } else {
    const block = clamp(intensity, 2, 80);
    const smallWidth = Math.max(1, Math.round(width / block));
    const smallHeight = Math.max(1, Math.round(height / block));
    const small = document.createElement("canvas");
    small.width = smallWidth;
    small.height = smallHeight;
    const smallCtx = small.getContext("2d");
    if (!smallCtx) return;
    smallCtx.drawImage(image, 0, 0, smallWidth, smallHeight);
    effectCtx.imageSmoothingEnabled = false;
    effectCtx.drawImage(small, 0, 0, smallWidth, smallHeight, 0, 0, width, height);
  }

  const mask = document.createElement("canvas");
  mask.width = width;
  mask.height = height;
  const maskCtx = mask.getContext("2d");
  if (!maskCtx) return;
  paintMask(maskCtx, spots, brushSize);

  effectCtx.globalCompositeOperation = "destination-in";
  effectCtx.drawImage(mask, 0, 0);
  effectCtx.globalCompositeOperation = "source-over";
  ctx.drawImage(effect, 0, 0);

  if (!includeSelection) return;
  const selected = spots.find((spot) => spot.id === selectedId);
  if (!selected) return;
  // Rectangles and circles are outlined by the on-screen selection layer, so
  // the canvas only has to trace freehand brush strokes.
  if (selected.shape !== "brush") return;
  ctx.save();
  ctx.strokeStyle = "rgba(99, 102, 241, 0.95)";
  ctx.lineWidth = Math.max(2, Math.max(width, height) / 320);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.setLineDash([]);
  traceSpot(ctx, selected);
  ctx.lineWidth = brushSize + ctx.lineWidth;
  ctx.stroke();
  ctx.restore();
}

/** Is the point inside the marked shape? */
function hitsSpot(spot: Spot, point: Point) {
  if (spot.shape === "brush") {
    const radius = Math.max(6, spot.w / 2);
    return spot.points.some((entry) => Math.hypot(entry.x - point.x, entry.y - point.y) <= radius);
  }
  if (spot.shape === "rect") {
    return (
      point.x >= spot.x &&
      point.x <= spot.x + spot.w &&
      point.y >= spot.y &&
      point.y <= spot.y + spot.h
    );
  }
  const radiusX = Math.max(1, spot.w / 2);
  const radiusY = Math.max(1, spot.h / 2);
  const dx = (point.x - (spot.x + radiusX)) / radiusX;
  const dy = (point.y - (spot.y + radiusY)) / radiusY;
  return dx * dx + dy * dy <= 1;
}

export default function ImageBlurRedact() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({ id: "image-blur-redact-file", sample: "raster" });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const idRef = useRef(0);
  const drawingRef = useRef(false);
  const movingRef = useRef(false);
  const movedRef = useRef(false);
  const startRef = useRef<Point>({ x: 0, y: 0 });
  const grabRef = useRef<Point>({ x: 0, y: 0 });
  const resizeRef = useRef<{
    handle: ResizeHandle;
    startX: number;
    startY: number;
    spot: Spot;
  } | null>(null);

  const [mode, setMode] = useState<RedactMode>("blur");
  const [shape, setShape] = useState<SpotShape>("rect");
  const [intensity, setIntensity] = useState(24);
  const [brushSize, setBrushSize] = useState(60);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [draft, setDraft] = useState<Spot | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [history, setHistory] = useState<Spot[][]>([]);
  const [format, setFormat] = useState<StudioOutputFormat>("png");
  /** The on-screen box of the preview canvas, relative to the stage. */
  const [canvasBox, setCanvasBox] = useState({ left: 0, top: 0, width: 0, height: 0 });

  const source = studio.source;
  const width = source?.image.naturalWidth ?? 0;
  const height = source?.image.naturalHeight ?? 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    if (!width || !height) return;

    // The backing store is locked to the source pixels. It is never resized
    // from the on-screen size, so the export always matches the source.
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const all = draft ? [...spots, draft] : spots;
    renderScene(
      ctx,
      source.image,
      all,
      width,
      height,
      mode,
      intensity,
      brushSize,
      selectedId,
      true,
    );
  }, [source, width, height, mode, intensity, brushSize, spots, draft, selectedId]);

  const signature = source ? `${source.url}:${width}x${height}` : "empty";
  useFittedCanvas(canvasRef, signature);

  /**
   * Track where the preview canvas actually sits inside the stage. The
   * selection layer is drawn in screen pixels, so it needs this box to line
   * the handles up with the marked area.
   */
  useEffect(() => {
    const canvas = canvasRef.current;
    const stage = canvas?.closest(".tp-image-stage");
    if (!canvas || !stage) return;
    const measure = () => {
      const stageRect = stage.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();
      setCanvasBox((previous) => {
        const next = {
          left: canvasRect.left - stageRect.left,
          top: canvasRect.top - stageRect.top,
          width: canvasRect.width,
          height: canvasRect.height,
        };
        const same =
          Math.abs(previous.left - next.left) < 0.5 &&
          Math.abs(previous.top - next.top) < 0.5 &&
          Math.abs(previous.width - next.width) < 0.5 &&
          Math.abs(previous.height - next.height) < 0.5;
        return same ? previous : next;
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(canvas);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [source]);

  const pointFromEvent = (event: ReactPointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: clamp(((event.clientX - rect.left) / Math.max(1, rect.width)) * width, 0, width),
      y: clamp(((event.clientY - rect.top) / Math.max(1, rect.height)) * height, 0, height),
    };
  };

  /** Map a screen point back to the source pixels of the preview. */
  const imagePointFromClient = (clientX: number, clientY: number): Point => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
    return {
      x: clamp(((clientX - rect.left) / rect.width) * width, 0, width),
      y: clamp(((clientY - rect.top) / rect.height) * height, 0, height),
    };
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!studio.source) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = pointFromEvent(event);
    startRef.current = point;

    if (shape !== "brush") {
      // Clicking an existing rectangle or circle selects it and starts a drag.
      const hit = [...spots].reverse().find((spot) => spot.shape !== "brush" && hitsSpot(spot, point));
      if (hit) {
        setSelectedId(hit.id);
        movingRef.current = true;
        movedRef.current = false;
        grabRef.current = { x: point.x - hit.x, y: point.y - hit.y };
        return;
      }
    }

    if (shape === "move") {
      movingRef.current = false;
      setSelectedId(null);
      return;
    }

    drawingRef.current = true;
    idRef.current += 1;
    setDraft({
      id: idRef.current,
      shape: shape === "brush" ? "brush" : shape,
      x: point.x,
      y: point.y,
      w: 0,
      h: 0,
      points: [point],
    });
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const point = pointFromEvent(event);

    if (movingRef.current && selectedId !== null) {
      if (!movedRef.current) {
        movedRef.current = true;
        setHistory((previous) => [...previous, spots]);
      }
      const grab = grabRef.current;
      setSpots((previous) =>
        previous.map((spot) =>
          spot.id === selectedId
            ? {
                ...spot,
                x: clamp(point.x - grab.x, 0, Math.max(0, width - spot.w)),
                y: clamp(point.y - grab.y, 0, Math.max(0, height - spot.h)),
              }
            : spot,
        ),
      );
      return;
    }

    if (!drawingRef.current) return;
    const start = startRef.current;
    setDraft((previous) => previous ? {
      ...previous,
      x: Math.min(start.x, point.x),
      y: Math.min(start.y, point.y),
      w: Math.abs(point.x - start.x),
      h: Math.abs(point.y - start.y),
      points: previous.shape === "brush" ? [...previous.points, point] : previous.points,
    } : previous);
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (movingRef.current) {
      movingRef.current = false;
      movedRef.current = false;
      return;
    }
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const point = pointFromEvent(event);
    const start = startRef.current;
    const moved = Math.abs(point.x - start.x) > 3 || Math.abs(point.y - start.y) > 3;
    const defaultSize = Math.max(width, height) * 0.08;
    const kind: Spot["shape"] = shape === "brush" ? "brush" : shape === "circle" ? "circle" : "rect";
    const spot: Spot = moved
      ? {
          id: idRef.current,
          shape: kind,
          x: Math.min(start.x, point.x),
          y: Math.min(start.y, point.y),
          w: Math.max(1, Math.abs(point.x - start.x)),
          h: Math.max(1, Math.abs(point.y - start.y)),
          points: kind === "brush" ? [start, point] : [],
        }
      : {
          id: idRef.current,
          shape: kind,
          x: start.x - defaultSize / 2,
          y: start.y - defaultSize / 2,
          w: defaultSize,
          h: defaultSize,
          points: kind === "brush" ? [start] : [],
        };
    setHistory((previous) => [...previous, spots]);
    setSpots((previous) => [...previous, spot]);
    setSelectedId(spot.id);
    setDraft(null);
  };

  const deleteSelected = useCallback(() => {
    if (selectedId === null) return;
    setHistory((previous) => [...previous, spots]);
    setSpots((previous) => previous.filter((spot) => spot.id !== selectedId));
    setSelectedId(null);
  }, [selectedId, spots]);

  /** Delete and Backspace remove the selected area, unless a field has focus. */
  useEffect(() => {
    if (selectedId === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Delete" && event.key !== "Backspace") return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      deleteSelected();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteSelected, selectedId]);

  /** Start a resize drag from one of the eight grips. */
  const startResize = (event: ReactPointerEvent<HTMLButtonElement>, handle: ResizeHandle) => {
    event.stopPropagation();
    event.preventDefault();
    const spot = spots.find((entry) => entry.id === selectedId);
    if (!spot) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = imagePointFromClient(event.clientX, event.clientY);
    resizeRef.current = { handle, startX: point.x, startY: point.y, spot };
    setHistory((previous) => [...previous, spots]);
  };

  const moveResize = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = resizeRef.current;
    if (!drag) return;
    const point = imagePointFromClient(event.clientX, event.clientY);
    const next = resizeShape(
      drag.spot,
      drag.handle,
      point.x - drag.startX,
      point.y - drag.startY,
      width,
      height,
    );
    setSpots((previous) =>
      previous.map((spot) => (spot.id === drag.spot.id ? next : spot)),
    );
  };

  const endResize = (event: ReactPointerEvent<HTMLButtonElement>) => {
    resizeRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const undo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((entries) => entries.slice(0, -1));
    setSpots(previous);
    setSelectedId(null);
    setDraft(null);
  };

  const clearAll = () => {
    if (spots.length === 0) return;
    setHistory((previous) => [...previous, spots]);
    setSpots([]);
    setSelectedId(null);
    setDraft(null);
  };

  const reset = () => {
    studio.clear();
    setSpots([]);
    setDraft(null);
    setSelectedId(null);
    setHistory([]);
    setMode("blur");
    setShape("rect");
    setIntensity(24);
    setBrushSize(60);
    setFormat("png");
  };

  const handleDownload = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !source) return;
    // Export without the selection ring, then restore the on-screen state.
    renderScene(ctx, source.image, spots, width, height, mode, intensity, brushSize, selectedId, false);
    void saveStudioCanvas(canvas, `${baseName(source.file.name)}-redacted`, format).finally(() => {
      renderScene(ctx, source.image, spots, width, height, mode, intensity, brushSize, selectedId, true);
    });
  };

  const selectedSpot = spots.find((spot) => spot.id === selectedId) ?? null;
  const selection = selectedSpot && selectedSpot.shape !== "brush" && width > 0 && height > 0 && canvasBox.width > 0
    ? {
        left: canvasBox.left + (selectedSpot.x / width) * canvasBox.width,
        top: canvasBox.top + (selectedSpot.y / height) * canvasBox.height,
        width: (selectedSpot.w / width) * canvasBox.width,
        height: (selectedSpot.h / height) * canvasBox.height,
      }
    : null;

  return (
    <ToolShell
      slug="image-blur-redact"
      title={tw("image-blur-redact.title")}
      icon="ScanEye"
      sampleLabel={tw("image-blur-redact.trySample")}
      resetLabel={t("clear")}
      onSample={() => { void studio.loadSample(); setSpots([]); setDraft(null); setSelectedId(null); setHistory([]); }}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("image-blur-redact.privacyRibbon")}
      input={
        <ToolPane id="redact-stage-title" title="Preview">
          <StudioInput controller={studio} />
          <StudioStage>
            {!studio.source ? (
              <StudioDrop controller={studio} title={t("dropImageHere")} hint="Drop, browse or press Ctrl+V to paste" />
            ) : (
              <>
                <canvas
                  ref={canvasRef}
                  className="max-w-full max-h-full object-contain"
                  aria-label="Drag on the image to mark areas to redact"
                  style={{ cursor: shape === "move" ? "grab" : "crosshair", touchAction: "none" }}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                />
                {selection ? (
                  <div className="tp-redact-selection">
                    <span
                      className="tp-redact-outline"
                      style={{
                        left: selection.left,
                        top: selection.top,
                        width: selection.width,
                        height: selection.height,
                      }}
                    />
                    {HANDLE_PLACEMENTS.map((placement) => (
                      <button
                        key={placement.id}
                        type="button"
                        className="tp-redact-handle"
                        style={{
                          left: selection.left + selection.width * placement.fx,
                          top: selection.top + selection.height * placement.fy,
                          cursor: placement.cursor,
                        }}
                        aria-label={`Resize from the ${placement.id} corner`}
                        onPointerDown={(event) => startResize(event, placement.id)}
                        onPointerMove={moveResize}
                        onPointerUp={endResize}
                        onPointerCancel={endResize}
                      />
                    ))}
                    <button
                      type="button"
                      className="tp-redact-delete"
                      style={{ left: selection.left + selection.width, top: selection.top }}
                      aria-label="Delete the selected area"
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={deleteSelected}
                    >
                      ×
                    </button>
                  </div>
                ) : null}
              </>
            )}
          </StudioStage>
          <ImageMeta parts={studio.source ? [
            { name: studio.source.file.name },
            `${width} × ${height}`,
            formatBytes(studio.source.file.size),
            `${spots.length} ${spots.length === 1 ? "area" : "areas"}`,
          ] : []} />
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane id="redact-controls-title" title="" actions={
          <ToolBadge tone="accent">{spots.length} marked</ToolBadge>
        }>
          <StudioControlRail
            footer={
              <StudioDownload
                label={t("download")}
                disabled={!studio.source}
                onClick={handleDownload}
              />
            }
          >
            <StudioSegments label="Effect" value={mode} options={MODE_OPTIONS} onChange={setMode} />
            <StudioSegments label="Shape" value={shape} options={SHAPE_OPTIONS} onChange={setShape} />
            <StudioSlider label="Intensity" value={intensity} min={2} max={80} onChange={setIntensity} />
            {shape === "brush" ? (
              <StudioSlider label="Brush size" value={brushSize} min={8} max={200} unit="px" onChange={setBrushSize} />
            ) : null}
            <StudioFormatToggle value={format} onChange={setFormat} />
            <p className="tp-tool-hint">
              Drag on the preview to mark an area. Click a marked rectangle or circle to select it, then drag to
              reposition it or pull one of the eight handles to resize it. Press Delete or Backspace, or use the
              × badge, to remove the selected area. The Move tool only rearranges marked areas.
            </p>
            <div className="tp-image-pills">
              <button
                type="button"
                className="tp-image-pill"
                disabled={selectedId === null}
                onClick={deleteSelected}
              >
                Delete Selected
              </button>
              <button
                type="button"
                className="tp-image-pill"
                disabled={history.length === 0}
                onClick={undo}
              >
                Undo
              </button>
              <button
                type="button"
                className="tp-image-pill"
                disabled={spots.length === 0}
                onClick={clearAll}
              >
                Clear all
              </button>
            </div>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
