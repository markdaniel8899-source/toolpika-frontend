"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Minus, Plus } from "lucide-react";

export type TimelineAction = "split" | "cutLeft" | "cutRight" | "trim";

/** Interactive waveform timeline with ruler, playhead, zoom and quick actions. */
export function AudioTimeline({
  peaks,
  duration,
  selection,
  onSelectionChange,
  playhead,
  onPlayheadChange,
  zoom = 1,
  onZoomChange,
  onAction,
  actionLabels,
  height = 190,
  highlight,
}: {
  peaks: number[];
  duration: number;
  selection: { start: number; end: number };
  onSelectionChange: (range: { start: number; end: number }) => void;
  playhead: number;
  onPlayheadChange: (seconds: number) => void;
  zoom?: number;
  onZoomChange?: (zoom: number) => void;
  onAction?: (action: TimelineAction) => void;
  actionLabels?: Record<TimelineAction, string>;
  height?: number;
  highlight?: { start: number; end: number }[];
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<"start" | "end" | "playhead" | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 700;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.scale(ratio, ratio);
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "rgba(79, 70, 229, 0.04)";
    ctx.fillRect(0, 0, width, height);

    const sec = duration > 0 ? width / duration : 0;
    const step = duration <= 10 ? 1 : duration <= 60 ? 5 : 15;
    ctx.strokeStyle = "rgba(120,120,150,.22)";
    ctx.fillStyle = "rgba(90,90,110,.8)";
    ctx.font = "9px ui-monospace, monospace";
    for (let t = 0; t <= duration; t += step) {
      const x = t * sec;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
      ctx.fillText(`${t}s`, x + 3, 11);
      for (let sub = 1; sub < 5; sub += 1) {
        const sx = (t + (sub * step) / 5) * sec;
        if (sx > width) break;
        ctx.beginPath(); ctx.moveTo(sx, 16); ctx.lineTo(sx, 22); ctx.stroke();
      }
    }

    for (const range of highlight ?? []) {
      if (range.end <= range.start) continue;
      ctx.fillStyle = "rgba(239, 68, 68, 0.18)";
      ctx.fillRect(range.start * sec, 0, (range.end - range.start) * sec, height);
    }

    const bar = width / Math.max(1, peaks.length);
    ctx.fillStyle = "rgba(79, 70, 229, 0.72)";
    for (let i = 0; i < peaks.length; i += 1) {
      const value = Math.max(0.01, peaks[i] ?? 0);
      const h = value * (height - 32);
      ctx.fillRect(i * bar, 24 + (height - 24 - h) / 2, Math.max(1, bar * 0.7), h);
    }

    ctx.fillStyle = "rgba(239, 68, 68, 0.16)";
    ctx.fillRect(0, 0, Math.max(0, selection.start) * sec, height);
    ctx.fillRect(Math.min(width, selection.end * sec), 0, Math.max(0, width - selection.end * sec), height);

    ctx.strokeStyle = "#4f46e5";
    ctx.lineWidth = 2;
    for (const x of [selection.start * sec, selection.end * sec]) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }

    ctx.fillStyle = "#f43f5e";
    ctx.fillRect(playhead * sec - 1, 0, 2, height);
  }, [peaks, duration, selection, playhead, height, highlight, zoom]);

  const timeAt = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(duration, ((event.clientX - rect.left) / rect.width) * duration));
  };

  const begin = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = ref.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const startX = (selection.start / Math.max(0.01, duration)) * rect.width;
    const endX = (selection.end / Math.max(0.01, duration)) * rect.width;
    const playX = (playhead / Math.max(0.01, duration)) * rect.width;
    if (Math.abs(x - startX) < 10) dragRef.current = "start";
    else if (Math.abs(x - endX) < 10) dragRef.current = "end";
    else if (Math.abs(x - playX) < 8) dragRef.current = "playhead";
    else {
      const time = timeAt(event);
      onPlayheadChange(time);
      onSelectionChange({ start: time, end: duration });
      return;
    }
    canvas.setPointerCapture(event.pointerId);
  };

  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const time = timeAt(event);
    if (dragRef.current === "start") onSelectionChange({ start: Math.min(time, selection.end - 0.01), end: selection.end });
    else if (dragRef.current === "end") onSelectionChange({ start: selection.start, end: Math.max(time, selection.start + 0.01) });
    else if (dragRef.current === "playhead") onPlayheadChange(time);
  };

  const end = () => { dragRef.current = null; };

  const actions: ReactNode = onAction && actionLabels ? (
    <div className="tp-timeline-actions">
      {(Object.keys(actionLabels) as TimelineAction[]).map((key) => (
        <button key={key} type="button" className="tp-pdf-secondary" onClick={() => onAction(key)}>
          {actionLabels[key]}
        </button>
      ))}
    </div>
  ) : null;

  return (
    <div className="tp-timeline">
      <div className="tp-timeline-toolbar">
        <span className="tp-media-label">Timeline</span>
        {onZoomChange ? (
          <div className="tp-timeline-zoom">
            <button type="button" aria-label="Zoom out" onClick={() => onZoomChange(Math.max(1, zoom / 1.5))}><Minus className="h-3 w-3" /></button>
            <span>{zoom.toFixed(1)}x</span>
            <button type="button" aria-label="Zoom in" onClick={() => onZoomChange(Math.min(16, zoom * 1.5))}><Plus className="h-3 w-3" /></button>
          </div>
        ) : null}
      </div>
      <canvas
        ref={ref}
        className="tp-media-canvas"
        style={{ height, width: `${100 * zoom}%` }}
        onPointerDown={begin}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
      />
      <div className="tp-timeline-times">
        <span>{selection.start.toFixed(3)}s</span>
        <span>{playhead.toFixed(3)}s</span>
        <span>{selection.end.toFixed(3)}s</span>
      </div>
      {actions}
    </div>
  );
}
