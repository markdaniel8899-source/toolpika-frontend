"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { UploadCloud } from "lucide-react";
import { decodeAudioFile, waveformPeaks } from "./audio-utils.logic";

/** Styled media picker that hides the native choose-file chrome. */
export function MediaFileInput({
  id,
  label,
  accept,
  fileName,
  onChange,
}: {
  id: string;
  label: string;
  accept: string;
  fileName?: string;
  onChange: (file: File | undefined) => void;
}) {
  return (
    <div className="tp-file-upload">
      <input
        id={id}
        type="file"
        accept={accept}
        className="tp-file-upload-input"
        onChange={(event) => onChange(event.target.files?.[0])}
      />
      <label htmlFor={id} className="tp-file-upload-label">
        <UploadCloud className="h-4 w-4" aria-hidden="true" />
        <span className="truncate">{fileName || label}</span>
      </label>
    </div>
  );
}

/** Canvas waveform with optional highlighted ranges and a playhead. */
export function WaveformCanvas({
  peaks,
  playhead = 0,
  ranges = [],
  selection,
  duration = 0,
  onSeek,
  height = 150,
}: {
  peaks: number[];
  playhead?: number;
  /** Ranges in seconds. */
  ranges?: { start: number; end: number }[];
  /** Selected range in seconds. */
  selection?: { start: number; end: number };
  duration?: number;
  onSeek?: (ratio: number) => void;
  height?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 600;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.scale(ratio, ratio);

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "rgba(79, 70, 229, 0.04)";
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "rgba(120, 120, 150, 0.25)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();

    const bar = width / Math.max(1, peaks.length);
    const color = selection ? "rgba(79, 70, 229, 0.85)" : "rgba(79, 70, 229, 0.7)";
    ctx.fillStyle = color;
    for (let i = 0; i < peaks.length; i += 1) {
      const value = Math.max(0.01, peaks[i] ?? 0);
      const h = value * (height - 8);
      ctx.fillRect(i * bar, (height - h) / 2, Math.max(1, bar * 0.7), h);
    }

    const secondsWidth = duration > 0 ? width / duration : 0;
    for (const range of ranges) {
      if (range.end <= range.start || secondsWidth <= 0) continue;
      const x = range.start * secondsWidth;
      const w = (range.end - range.start) * secondsWidth;
      ctx.fillStyle = "rgba(239, 68, 68, 0.22)";
      ctx.fillRect(x, 0, w, height);
    }
    if (selection && secondsWidth > 0) {
      ctx.fillStyle = "rgba(79, 70, 229, 0.10)";
      ctx.fillRect(selection.start * secondsWidth, 0, Math.max(2, (selection.end - selection.start) * secondsWidth), height);
    }

    if (playhead >= 0 && playhead <= 1) {
      ctx.fillStyle = "#4f46e5";
      ctx.fillRect(playhead * width - 1, 0, 2, height);
    }
  }, [peaks, playhead, ranges, selection, duration, height]);

  return (
    <canvas
      ref={ref}
      className="tp-media-canvas"
      style={{ height }}
      onClick={(event) => {
        if (!onSeek) return;
        const rect = event.currentTarget.getBoundingClientRect();
        onSeek((event.clientX - rect.left) / rect.width);
      }}
    />
  );
}

/** Loads a file into an AudioBuffer and keeps waveform peaks ready. */
export function useAudioSource() {
  const [file, setFile] = useState<File | null>(null);
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (incoming: File | undefined) => {
    if (!incoming) return;
    setFile(incoming);
    setBusy(true);
    setProgress(0);
    setError("");
    try {
      const decoded = await decodeAudioFile(incoming, setProgress);
      setBuffer(decoded);
      setPeaks(waveformPeaks(decoded));
    } catch {
      setError("That audio file could not be decoded in this browser.");
      setBuffer(null);
      setPeaks([]);
    } finally {
      setBusy(false);
      setProgress(0);
    }
  }, []);

  const clear = useCallback(() => {
    setFile(null);
    setBuffer(null);
    setPeaks([]);
    setError("");
    setProgress(0);
  }, []);

  return { file, buffer, peaks, progress, busy, error, load, clear } as const;
}

/** A simple audio player hook for auditioning edits in place. */
export function useAudioPlayer(buffer: AudioBuffer | null) {
  const sourceRef: RefObject<AudioBufferSourceNode | null> = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);

  const stop = useCallback(() => {
    try { sourceRef.current?.stop(); } catch { /* already stopped */ }
    sourceRef.current = null;
    setPlaying(false);
  }, []);

  const play = useCallback((from = 0) => {
    stop();
    if (!buffer) return;
    const Ctx = window.AudioContext;
    const context = new Ctx();
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start(0, Math.max(0, Math.min(buffer.duration - 0.01, from)));
    source.onended = () => { setPlaying(false); setPosition(0); void context.close(); };
    sourceRef.current = source;
    setPlaying(true);
    setPosition(from / Math.max(0.01, buffer.duration));
  }, [buffer, stop]);

  useEffect(() => () => stop(), [stop]);
  return { playing, position, play, stop } as const;
}
