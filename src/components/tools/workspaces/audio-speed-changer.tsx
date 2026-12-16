"use client";

import { MediaDropzone } from "./media-dropzone-ui";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Gauge } from "lucide-react";
import { createSampleAudioFile, encodeWav, yieldToUI } from "./audio-utils.logic";
import { MediaInfoPill, MediaDownload, MediaProgress, MediaShell, downloadMedia, formatTime } from "./media-workspace-ui";
import { WaveformCanvas, useAudioSource } from "./audio-workspace-ui";

async function changeSpeedPitch(buffer: AudioBuffer, speed: number, semitones: number, onProgress?: (n: number) => void): Promise<AudioBuffer> {
  const Ctx = window.AudioContext;
  const context = new Ctx();
  const ratio = speed * 2 ** (semitones / 12);
  const frames = Math.max(1, Math.round(buffer.length / speed));
  const output = context.createBuffer(buffer.numberOfChannels, frames, buffer.sampleRate);
  const chunk = Math.max(1, Math.floor(frames / 30));
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    const source = buffer.getChannelData(c);
    const target = output.getChannelData(c);
    for (let i = 0; i < frames; i += 1) {
      const from = i * ratio;
      const index = Math.min(source.length - 1, Math.floor(from));
      const fraction = from - index;
      target[i] = (source[index] ?? 0) * (1 - fraction) + (source[index + 1] ?? 0) * fraction;
      if (onProgress && i % chunk === 0 && c === 0) { onProgress(Math.round((i / frames) * 70)); await yieldToUI(); }
    }
  }
  void context.close();
  return output;
}

export default function AudioSpeedChanger() {
  const tw = useTranslations("tools");
  const k = "audio-speed-changer";
  const source = useAudioSource();
  const [speed, setSpeed] = useState("1");
  const [pitch, setPitch] = useState("0");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");

  const duration = source.buffer?.duration ?? 0;
  const outputDuration = duration / (Number(speed) || 1);

  const preset = (value: number, semitones: number) => { setSpeed(String(value)); setPitch(String(semitones)); };

  const run = async () => {
    if (!source.buffer) return;
    setBusy(true); setProgress(2); setMessage("");
    try {
      const changed = await changeSpeedPitch(source.buffer, Number(speed) || 1, Number(pitch) || 0, setProgress);
      setProgress(78);
      const wav = await encodeWav(changed, 16, setProgress);
      downloadMedia(wav, "speed-pitch.wav");
      setMessage(tw(`${k}.savedLabel`));
    } catch { setMessage(tw(`${k}.errorLabel`)); }
    finally { setBusy(false); setProgress(0); }
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Gauge"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => void source.load(createSampleAudioFile())}
      onReset={() => { source.clear(); setSpeed("1"); setPitch("0"); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={source.error || message || undefined}
      stage={
        <>
          <MediaDropzone id="audio-speed-file" kind="audio" accept="audio/*,.wav,.mp3,.ogg,.m4a" fileName={source.file?.name} onChange={(f) => void source.load(f)} />
          {source.buffer ? (
            <><MediaInfoPill parts={[`${(source.buffer.sampleRate / 1000).toFixed(1)}kHz`, formatTime(duration, true)]} /><WaveformCanvas peaks={source.peaks} /></>
          ) : <p className="tp-tool-hint">{tw(`${k}.emptyHint`)}</p>}
        </>
      }
      controls={
        <>
          <div className="tp-media-metric"><span>{tw(`${k}.inputLabel`)}</span><strong>{formatTime(duration, true)}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.outputLabel`)}</span><strong>{formatTime(outputDuration, true)}</strong></div>
          <label className="tp-tool-label" htmlFor="audio-speed-speed">{tw(`${k}.speedLabel`)}</label>
          <input id="audio-speed-speed" className="tp-media-field" type="number" min={0.5} max={2} step="0.05" value={speed} onChange={(e) => setSpeed(e.target.value)} />
          <label className="tp-tool-label" htmlFor="audio-speed-pitch">{tw(`${k}.pitchLabel`)}</label>
          <input id="audio-speed-pitch" className="tp-media-field" type="number" min={-12} max={12} step="1" value={pitch} onChange={(e) => setPitch(e.target.value)} />
          <div className="tp-media-row">
            <button type="button" className="tp-pdf-secondary" onClick={() => preset(1.25, 0)}>{tw(`${k}.podcastLabel`)}</button>
            <button type="button" className="tp-pdf-secondary" onClick={() => preset(0.75, -4)}>{tw(`${k}.slowedLabel`)}</button>
            <button type="button" className="tp-pdf-secondary" onClick={() => preset(1, 0)}>{tw(`${k}.resetPresetLabel`)}</button>
          </div>
          {busy ? <MediaProgress progress={progress} label={tw(`${k}.progressLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => void run()} disabled={!source.buffer} busy={busy} />
        </>
      }
    />
  );
}
