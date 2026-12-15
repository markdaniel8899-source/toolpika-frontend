"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { UploadCloud } from "lucide-react";
import { formatMediaBytes } from "./media-workspace-ui";
import { loadVideoFile, type VideoInfo } from "./video-utils.logic";

/** Styled video picker. */
export function VideoFileInput({
  id,
  label,
  fileName,
  onChange,
  multiple = false,
}: {
  id: string;
  label: string;
  fileName?: string;
  onChange: (file: File | undefined) => void;
  multiple?: boolean;
}) {
  return (
    <div className="tp-file-upload">
      <input
        id={id}
        type="file"
        accept="video/*,.mp4,.webm,.mov"
        multiple={multiple}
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

/** Video preview with a timeline scrubber and time readout. */
export function VideoStage({
  info,
  time,
  onSeek,
  overlay,
}: {
  info: VideoInfo | null;
  time: number;
  onSeek?: (seconds: number) => void;
  overlay?: ReactNode;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video || !info) return;
    video.currentTime = Math.max(0, Math.min(info.duration - 0.01, time));
  }, [info, time]);

  if (!info) return <p className="tp-tool-hint">Load a video to see its preview here.</p>;
  return (
    <>
      <div style={{ position: "relative", borderRadius: 10, overflow: "hidden", background: "#0b0b14" }}>
        <video
          ref={ref}
          src={info.url}
          muted
          playsInline
          className="tp-media-video"
          style={{ display: "block", width: "100%" }}
        />
        {overlay}
      </div>
      <input
        type="range"
        min={0}
        max={Math.max(0.01, info.duration)}
        step={0.01}
        value={Math.min(time, info.duration)}
        onChange={(event) => onSeek?.(Number(event.target.value))}
        style={{ width: "100%", marginTop: 10, accentColor: "#4f46e5" }}
      />
      <div className="tp-media-row">
        <span className="tp-media-label">{formatMediaBytes(0)}</span>
        <span className="tp-media-label">{time.toFixed(2)}s / {info.duration.toFixed(2)}s</span>
      </div>
    </>
  );
}

/** Loads a local video file into a preview element. */
export function useVideoSource() {
  const [info, setInfo] = useState<VideoInfo | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async (incoming: File | undefined) => {
    if (!incoming) return;
    setBusy(true);
    setError("");
    try {
      const loaded = await loadVideoFile(incoming);
      setInfo((previous) => {
        if (previous) URL.revokeObjectURL(previous.url);
        return loaded;
      });
      setFile(incoming);
    } catch {
      setError("That video could not be decoded in this browser.");
    } finally {
      setBusy(false);
    }
  }, []);

  const clear = useCallback(() => {
    setInfo((previous) => {
      if (previous) URL.revokeObjectURL(previous.url);
      return null;
    });
    setFile(null);
    setError("");
  }, []);

  useEffect(() => () => {
    if (info) URL.revokeObjectURL(info.url);
  }, [info]);

  return { info, file, busy, error, load, clear };
}

/** A short animated sample rendered offline with canvas and MediaRecorder. */
export async function createSampleVideoFile(): Promise<File> {
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_context");
  const stream = canvas.captureStream(24);
  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm";
  const recorder = new MediaRecorder(stream, { mimeType: mime });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
  const done = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });
  recorder.start();
  for (let frame = 0; frame < 72; frame += 1) {
    const t = frame / 24;
    const gradient = ctx.createLinearGradient(0, 0, 1280, 720);
    gradient.addColorStop(0, "#151727");
    gradient.addColorStop(1, "#4f46e5");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 72px Arial, sans-serif";
    ctx.fillText("TOOLPIKA VIDEO SAMPLE", 150, 360);
    ctx.font = "500 34px Arial, sans-serif";
    ctx.fillText(`${t.toFixed(2)} s`, 150, 420);
    ctx.fillStyle = "#818cf8";
    ctx.fillRect(120, 500, 900 * ((frame % 24) / 24), 12);
    await new Promise((resolve) => window.setTimeout(resolve, 42));
  }
  recorder.stop();
  await done;
  stream.getVideoTracks().forEach((track) => track.stop());
  return new File(chunks, "toolpika-sample.webm", { type: "video/webm" });
}
