/**
 * Shared browser video helpers for the Video category.
 *
 * All decoding, frame capture and recording happens locally. Long operations
 * yield between frames so progress bars stay smooth.
 */

import { yieldToUI } from "./audio-utils.logic";

export interface VideoInfo {
  url: string;
  duration: number;
  width: number;
  height: number;
  video: HTMLVideoElement;
}

/** Load a local video file and wait until its metadata is available. */
export function loadVideoFile(file: File): Promise<VideoInfo> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "auto";
    video.muted = true;
    video.playsInline = true;
    video.onloadedmetadata = () => resolve({
      url,
      duration: Number.isFinite(video.duration) ? video.duration : 0,
      width: video.videoWidth,
      height: video.videoHeight,
      video,
    });
    video.onerror = () => { URL.revokeObjectURL(url); reject(new Error("decode_failed")); };
    video.src = url;
  });
}

/** Seek a video to a time and wait for the frame to be ready. */
export function seekVideo(video: HTMLVideoElement, time: number): Promise<void> {
  return new Promise((resolve) => {
    const onSeek = () => { video.removeEventListener("seeked", onSeek); resolve(); };
    video.addEventListener("seeked", onSeek);
    video.currentTime = Math.max(0, Math.min(video.duration - 0.01, time));
  });
}

/** Draw a single frame to a canvas and encode it. */
export async function captureFrame(
  video: HTMLVideoElement,
  time: number,
  type: "image/png" | "image/jpeg" = "image/png",
  quality = 0.92,
): Promise<Blob> {
  await seekVideo(video, time);
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth || 1280;
  canvas.height = video.videoHeight || 720;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_context");
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  if (!blob) throw new Error("encode_failed");
  return blob;
}

/**
 * Re-record a range of a video through a canvas stream.
 * This keeps the work inside the browser and produces a WebM file.
 */
export async function recordVideoRange(
  info: VideoInfo,
  start: number,
  end: number,
  options: { speed?: number; mute?: boolean; onProgress?: (percent: number) => void } = {},
): Promise<Blob> {
  const speed = Math.max(0.1, options.speed ?? 1);
  const canvas = document.createElement("canvas");
  canvas.width = info.width || 1280;
  canvas.height = info.height || 720;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no_context");
  const stream = canvas.captureStream(30);
  const capture = (info.video as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream;
  if (!options.mute && capture) {
    const original = capture.call(info.video);
    for (const track of original.getAudioTracks()) stream.addTrack(track);
  }
  const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
    ? "video/webm;codecs=vp9,opus"
    : MediaRecorder.isTypeSupported("video/webm")
      ? "video/webm"
      : "";
  if (!mime) throw new Error("no_encoder");
  const recorder = new MediaRecorder(stream, { mimeType: mime });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
  const done = new Promise<void>((resolve) => { recorder.onstop = () => resolve(); });

  await seekVideo(info.video, start);
  info.video.playbackRate = speed;
  recorder.start(200);
  info.video.play();

  const total = Math.max(0.05, end - start);
  let elapsed = 0;
  const tick = 100;
  while (elapsed < total) {
    await new Promise((resolve) => window.setTimeout(resolve, tick));
    elapsed = Math.max(0, Math.min(total, info.video.currentTime - start));
    ctx.drawImage(info.video, 0, 0, canvas.width, canvas.height);
    options.onProgress?.(Math.round((elapsed / total) * 100));
    await yieldToUI();
    if (info.video.ended) break;
  }
  recorder.stop();
  await done;
  info.video.pause();
  info.video.playbackRate = 1;
  stream.getVideoTracks().forEach((track) => track.stop());
  return new Blob(chunks, { type: mime });
}

/** Format milliseconds as a timecode with a chosen separator. */
export function formatTimecode(ms: number, separator: ":" | "." = ":"): string {
  const safe = Math.max(0, Math.round(ms));
  const hours = Math.floor(safe / 3_600_000);
  const minutes = Math.floor((safe % 3_600_000) / 60_000);
  const seconds = Math.floor((safe % 60_000) / 1000);
  const millis = safe % 1000;
  return `${String(hours).padStart(2, "0")}${separator}${String(minutes).padStart(2, "0")}${separator}${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

/** Parse an SRT or WebVTT timestamp into milliseconds. */
export function parseTimestamp(value: string): number {
  const match = /(\d+):(\d{2}):(\d{2})[.,](\d{1,3})/u.exec(value);
  if (!match) return 0;
  return Number(match[1]) * 3_600_000 + Number(match[2]) * 60_000 + Number(match[3]) * 1000 + Number((match[4] ?? "0").padEnd(3, "0"));
}

export interface Cue { start: number; end: number; text: string }

/** Parse SRT or VTT cues from pasted text. */
export function parseSubtitles(text: string): Cue[] {
  const blocks = text.replace(/\r/gu, "").split(/\n\s*\n/u);
  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").filter((line) => line.trim());
    const timeLine = lines.find((line) => line.includes("-->"));
    if (!timeLine) continue;
    const [from, to] = timeLine.split("-->").map((part) => part.trim());
    const textLines = lines.slice(lines.indexOf(timeLine) + 1);
    cues.push({
      start: parseTimestamp(from ?? "0"),
      end: parseTimestamp((to ?? "0").split(/\s/u)[0] ?? "0"),
      text: textLines.join("\n"),
    });
  }
  return cues;
}

/** Write cues as WebVTT. */
export function toVtt(cues: Cue[]): string {
  return ["WEBVTT", "", ...cues.map((cue) =>
    `${formatTimecode(cue.start, ".")} --> ${formatTimecode(cue.end, ".")}\n${cue.text}`,
  )].join("\n\n");
}

/** Write cues as SubRip. */
export function toSrt(cues: Cue[]): string {
  return cues.map((cue, index) =>
    `${index + 1}\n${formatTimecode(cue.start)} --> ${formatTimecode(cue.end)}\n${cue.text}`,
  ).join("\n\n");
}

/** Shift every cue by a millisecond offset. */
export function shiftCues(cues: Cue[], offsetMs: number): Cue[] {
  return cues.map((cue) => ({
    start: Math.max(0, cue.start + offsetMs),
    end: Math.max(0, cue.end + offsetMs),
    text: cue.text,
  })).filter((cue) => cue.end > cue.start);
}

/** Strip common HTML tags from subtitle text. */
export function cleanCueText(text: string): string {
  return text
    .replace(/<[^>]+>/gu, "")
    .replace(/&amp;/gu, "&")
    .replace(/&lt;/gu, "<")
    .replace(/&gt;/gu, ">")
    .trim();
}

/** Read a four character code from a binary container. */
export function containerBrand(bytes: Uint8Array): string {
  if (bytes.length < 12) return "";
  const box = String.fromCharCode(bytes[4] ?? 0, bytes[5] ?? 0, bytes[6] ?? 0, bytes[7] ?? 0);
  if (box !== "ftyp") return "";
  return String.fromCharCode(bytes[8] ?? 0, bytes[9] ?? 0, bytes[10] ?? 0, bytes[11] ?? 0).replace(/[^\x20-\x7e]/gu, "");
}

/** Estimate the aspect ratio label for a size. */
export function aspectLabel(width: number, height: number): string {
  if (height > 0 && width / height > 1.4) return "16:9 landscape";
  if (height > 0 && width / height < 0.8) return "9:16 vertical";
  if (height > 0 && Math.abs(width - height) / Math.max(width, height) < 0.08) return "1:1 square";
  return "4:3 or custom";
}

/** Estimate average bitrate in megabits per second. */
export function estimateBitrate(sizeBytes: number, duration: number): number {
  if (duration <= 0) return 0;
  return (sizeBytes * 8) / duration / 1_000_000;
}

export { yieldToUI };
