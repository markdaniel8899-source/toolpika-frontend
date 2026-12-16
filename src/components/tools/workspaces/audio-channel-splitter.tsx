"use client";

import { MediaDropzone } from "./media-dropzone-ui";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Split } from "lucide-react";
import { analyzeLevels, createSampleAudioFile, encodeWav, toMono } from "./audio-utils.logic";
import { MediaInfoPill, MediaDownload, MediaProgress, MediaShell, downloadMedia } from "./media-workspace-ui";
import { WaveformCanvas, useAudioSource } from "./audio-workspace-ui";

export default function AudioChannelSplitter() {
  const tw = useTranslations("tools");
  const k = "audio-channel-splitter";
  const source = useAudioSource();
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");

  const channels = source.buffer?.numberOfChannels ?? 0;
  const levels = useMemo(() => {
    if (!source.buffer) return [];
    const result = [];
    for (let c = 0; c < source.buffer.numberOfChannels; c += 1) {
      const data = source.buffer.getChannelData(c);
      let peak = 0;
      for (let i = 0; i < data.length; i += 97) peak = Math.max(peak, Math.abs(data[i] ?? 0));
      result.push(20 * Math.log10(Math.max(1e-6, peak)));
    }
    return result;
  }, [source.buffer]);

  const phase = useMemo(() => {
    if (!source.buffer || channels < 2) return 0;
    const left = source.buffer.getChannelData(0);
    const right = source.buffer.getChannelData(1);
    let dot = 0;
    let energy = 0;
    for (let i = 0; i < left.length; i += 101) {
      dot += (left[i] ?? 0) * (right[i] ?? 0);
      energy += (left[i] ?? 0) ** 2 + (right[i] ?? 0) ** 2;
    }
    return energy > 0 ? dot / energy : 0;
  }, [source.buffer, channels]);

  const exportWav = async (buffer: AudioBuffer, name: string, percent: number) => {
    setProgress(percent);
    const wav = await encodeWav(buffer, 16);
    downloadMedia(wav, name);
  };

  const run = async () => {
    if (!source.buffer) return;
    setBusy(true); setProgress(4); setMessage("");
    try {
      const Ctx = window.AudioContext;
      const context = new Ctx();
      for (let c = 0; c < source.buffer.numberOfChannels; c += 1) {
        const single = context.createBuffer(1, source.buffer.length, source.buffer.sampleRate);
        single.getChannelData(0).set(source.buffer.getChannelData(c));
        await exportWav(single, c === 0 ? "left.wav" : "right.wav", 20 + c * 30);
      }
      void context.close();
      if (source.buffer.numberOfChannels > 1) {
        await exportWav(toMono(source.buffer), "mono.wav", 85);
      }
      setMessage(tw(`${k}.savedLabel`));
    } catch { setMessage(tw(`${k}.errorLabel`)); }
    finally { setBusy(false); setProgress(0); }
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Split"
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
          <MediaDropzone id="audio-split-file" kind="audio" accept="audio/*,.wav,.mp3,.ogg,.m4a" fileName={source.file?.name} onChange={(f) => void source.load(f)} />
          {source.buffer ? (
            <><MediaInfoPill parts={[`${channels}ch`, `${(source.buffer.sampleRate / 1000).toFixed(1)}kHz`]} /><WaveformCanvas peaks={source.peaks} /></>
          ) : <p className="tp-tool-hint">{tw(`${k}.emptyHint`)}</p>}
        </>
      }
      controls={
        <>
          <div className="tp-media-metric"><span>{tw(`${k}.channelsLabel`)}</span><strong>{channels || "-"}</strong></div>
          {levels.map((level, index) => (
            <div className="tp-media-metric" key={index}>
              <span>{index === 0 ? tw(`${k}.leftLabel`) : tw(`${k}.rightLabel`)}</span>
              <strong>{level.toFixed(1)} dB</strong>
            </div>
          ))}
          <div className="tp-media-metric"><span>{tw(`${k}.phaseLabel`)}</span><strong>{phase.toFixed(2)}</strong></div>
          <p className="tp-tool-hint">{tw(`${k}.phaseHint`)}</p>
          {busy ? <MediaProgress progress={progress} label={tw(`${k}.progressLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => void run()} disabled={!source.buffer} busy={busy} />
        </>
      }
    />
  );
}
