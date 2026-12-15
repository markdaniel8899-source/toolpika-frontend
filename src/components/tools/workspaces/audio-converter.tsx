"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Repeat2 } from "lucide-react";
import { createSampleAudioFile, encodeWav, toMono, yieldToUI } from "./audio-utils.logic";
import { MediaInfoPill, MediaDownload, MediaProgress, MediaShell, downloadMedia, formatTime } from "./media-workspace-ui";
import { MediaFileInput, WaveformCanvas, useAudioSource } from "./audio-workspace-ui";

async function resample(buffer: AudioBuffer, rate: number, onProgress?: (n: number) => void): Promise<AudioBuffer> {
  if (buffer.sampleRate === rate) return buffer;
  const Ctx = window.AudioContext;
  const context = new Ctx();
  const frames = Math.round((buffer.length * rate) / buffer.sampleRate);
  const output = context.createBuffer(buffer.numberOfChannels, frames, rate);
  const chunk = Math.max(1, Math.floor(frames / 25));
  for (let c = 0; c < buffer.numberOfChannels; c += 1) {
    const source = buffer.getChannelData(c);
    const target = output.getChannelData(c);
    for (let i = 0; i < frames; i += 1) {
      const from = (i * buffer.sampleRate) / rate;
      const index = Math.floor(from);
      const fraction = from - index;
      target[i] = (source[index] ?? 0) * (1 - fraction) + (source[index + 1] ?? 0) * fraction;
      if (onProgress && i % chunk === 0 && c === 0) { onProgress(Math.round((i / frames) * 50)); await yieldToUI(); }
    }
  }
  void context.close();
  return output;
}

export default function AudioConverter() {
  const tw = useTranslations("tools");
  const k = "audio-converter";
  const source = useAudioSource();
  const [depth, setDepth] = useState("16");
  const [rate, setRate] = useState("48000");
  const [mono, setMono] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");

  const run = async () => {
    if (!source.buffer) return;
    setBusy(true); setProgress(4); setMessage("");
    try {
      let result = source.buffer;
      if (mono) result = toMono(result);
      result = await resample(result, Number(rate), setProgress);
      setProgress(64);
      const wav = await encodeWav(result, depth === "24" ? 24 : 16, setProgress);
      downloadMedia(wav, mono ? "converted-mono.wav" : "converted.wav");
      setMessage(`${(result.sampleRate / 1000).toFixed(1)}kHz ${depth}-bit WAV saved`);
    } catch { setMessage(tw(`${k}.errorLabel`)); }
    finally { setBusy(false); setProgress(0); }
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Repeat2"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => void source.load(createSampleAudioFile())}
      onReset={() => { source.clear(); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={source.error || message || undefined}
      stage={
        <>
          <MediaFileInput id="audio-converter-file" label={tw(`${k}.chooseLabel`)} accept="audio/*,.wav,.mp3,.ogg,.m4a,.webm" fileName={source.file?.name} onChange={(f) => void source.load(f)} />
          {source.buffer ? (
            <><MediaInfoPill parts={[source.file?.name.split(".").pop()?.toUpperCase() ?? "AUDIO", `${(source.buffer.sampleRate / 1000).toFixed(1)}kHz`, `${source.buffer.numberOfChannels}ch`, formatTime(source.buffer.duration, true)]} /><WaveformCanvas peaks={source.peaks} /></>
          ) : <p className="tp-tool-hint">{tw(`${k}.emptyHint`)}</p>}
        </>
      }
      controls={
        <>
          <div className="tp-media-metric"><span>{tw(`${k}.sourceLabel`)}</span><strong>{source.buffer ? `${(source.buffer.sampleRate / 1000).toFixed(1)}kHz` : "-"}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.targetLabel`)}</span><strong>{(Number(rate) / 1000).toFixed(1)}kHz</strong></div>
          <label className="tp-tool-label" htmlFor="audio-converter-rate">{tw(`${k}.rateLabel`)}</label>
          <select id="audio-converter-rate" className="tp-media-field" value={rate} onChange={(e) => setRate(e.target.value)}>
            <option value="44100">44.1 kHz</option>
            <option value="48000">48 kHz</option>
          </select>
          <label className="tp-tool-label" htmlFor="audio-converter-depth">{tw(`${k}.depthLabel`)}</label>
          <select id="audio-converter-depth" className="tp-media-field" value={depth} onChange={(e) => setDepth(e.target.value)}>
            <option value="16">16-bit PCM</option>
            <option value="24">24-bit PCM</option>
          </select>
          <label className="tp-tool-check" htmlFor="audio-converter-mono"><input id="audio-converter-mono" type="checkbox" checked={mono} onChange={(e) => setMono(e.target.checked)} /><span>{tw(`${k}.monoLabel`)}</span></label>
          {busy ? <MediaProgress progress={progress} label={tw(`${k}.progressLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => void run()} disabled={!source.buffer} busy={busy} />
        </>
      }
    />
  );
}
