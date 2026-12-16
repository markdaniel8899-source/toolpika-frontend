"use client";

import { MediaDropzone } from "./media-dropzone-ui";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Volume2 } from "lucide-react";
import { decodeAudioFile, encodeWav } from "./audio-utils.logic";
import { MediaDownload, MediaInfoPill, MediaProgress, MediaShell, downloadMedia, formatTime } from "./media-workspace-ui";
import { WaveformCanvas } from "./audio-workspace-ui";
import { createSampleVideoFile, useVideoSource } from "./video-workspace-ui";
import { formatMediaBytes } from "./media-workspace-ui";

export default function VideoToAudio() {
  const tw = useTranslations("tools");
  const k = "video-to-audio";
  const video = useVideoSource();
  const [peaks, setPeaks] = useState<number[]>([]);
  const [duration, setDuration] = useState(0);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = async (file: File | undefined) => {
    await video.load(file);
    setPeaks([]);
    setMessage("");
    if (!file) return;
    setBusy(true);
    setProgress(2);
    try {
      const buffer = await decodeAudioFile(file, setProgress);
      const size = Math.max(1, Math.floor(buffer.length / 1400));
      const values: number[] = [];
      for (let i = 0; i < 1400; i += 1) {
        let max = 0;
        for (let j = i * size; j < Math.min((i + 1) * size, buffer.length); j += 1) max = Math.max(max, Math.abs(buffer.getChannelData(0)[j] ?? 0));
        values.push(max);
      }
      setPeaks(values);
      setDuration(buffer.duration);
    } catch {
      setMessage(tw(`${k}.errorLabel`));
    } finally {
      setBusy(false);
      setProgress(0);
    }
  };

  const run = async () => {
    if (!video.file) return;
    setBusy(true); setProgress(4); setMessage("");
    try {
      const buffer = await decodeAudioFile(video.file, setProgress);
      setProgress(70);
      const wav = await encodeWav(buffer, 16, setProgress);
      downloadMedia(wav, "audio.wav");
      setMessage(tw(`${k}.savedLabel`));
    } catch { setMessage(tw(`${k}.errorLabel`)); }
    finally { setBusy(false); setProgress(0); }
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Volume2"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => void createSampleVideoFile().then((file) => void load(file))}
      onReset={() => { video.clear(); setPeaks([]); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={video.error || message || undefined}
      stage={
        <>
          <MediaDropzone id="video-to-audio-file" kind="video" fileName={video.file?.name} onChange={(f) => void load(f)} />
          {video.info ? <MediaInfoPill parts={[video.file?.name.split(".").pop()?.toUpperCase() ?? "VIDEO", `${video.info.width}x${video.info.height}`, formatTime(video.info.duration, true), formatMediaBytes(video.file?.size ?? 0)]} /> : null}
          {peaks.length ? <WaveformCanvas peaks={peaks} /> : <p className="tp-tool-hint">{tw(`${k}.emptyHint`)}</p>}
        </>
      }
      controls={
        <>
          <div className="tp-media-metric"><span>{tw(`${k}.durationLabel`)}</span><strong>{formatTime(duration, true)}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.formatLabel`)}</span><strong>WAV 16-bit</strong></div>
          {busy ? <MediaProgress progress={progress} label={tw(`${k}.progressLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => void run()} disabled={!video.file} busy={busy} />
        </>
      }
    />
  );
}
