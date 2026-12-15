"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Scissors } from "lucide-react";
import { createSampleAudioFile, encodeWav, sliceBuffer } from "./audio-utils.logic";
import { MediaInfoPill, MediaDownload, MediaProgress, MediaShell, downloadMedia, formatMediaBytes, formatTime } from "./media-workspace-ui";
import { MediaFileInput, WaveformCanvas, useAudioPlayer, useAudioSource } from "./audio-workspace-ui";

function snapToZero(buffer: AudioBuffer, seconds: number): number {
  const data = buffer.getChannelData(0);
  const center = Math.round(seconds * buffer.sampleRate);
  const radius = Math.round(buffer.sampleRate * 0.015);
  let best = center;
  let bestValue = Infinity;
  for (let i = Math.max(0, center - radius); i < Math.min(data.length, center + radius); i += 1) {
    const value = Math.abs(data[i] ?? 0);
    if (value < bestValue) { bestValue = value; best = i; }
  }
  return best / buffer.sampleRate;
}

export default function AudioTrimmer() {
  const tw = useTranslations("tools");
  const k = "audio-trimmer";
  const source = useAudioSource();
  const player = useAudioPlayer(source.buffer);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [snap, setSnap] = useState(true);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const duration = source.buffer?.duration ?? 0;
  const selection = useMemo(() => ({ start, end }), [start, end]);
  const cutSeconds = Math.max(0, end - start);

  const choose = async (file: File | undefined) => {
    await source.load(file);
    if (file) { setStart(0); setEnd(0); setMessage(""); }
  };

  const run = async () => {
    if (!source.buffer || end <= start) return;
    setBusy(true);
    setProgress(2);
    setMessage("");
    try {
      const from = snap ? snapToZero(source.buffer, start) : start;
      const to = snap ? snapToZero(source.buffer, end) : end;
      const sliced = sliceBuffer(source.buffer, from, to);
      setProgress(45);
      const wav = await encodeWav(sliced, 16, setProgress);
      downloadMedia(wav, "trimmed.wav");
      setMessage(`${formatTime(to - from, true)} saved as WAV`);
    } catch {
      setMessage("The trim could not be completed.");
    } finally {
      setBusy(false);
      setProgress(0);
    }
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Scissors"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => void choose(createSampleAudioFile())}
      onReset={() => { source.clear(); player.stop(); setStart(0); setEnd(0); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={source.error || message || undefined}
      stage={
        <>
          <MediaFileInput id="audio-trimmer-file" label={tw(`${k}.chooseLabel`)} accept="audio/*,.wav,.mp3,.ogg,.m4a" fileName={source.file?.name} onChange={(f) => void choose(f)} />
          {source.buffer ? (
            <>
              <MediaInfoPill parts={["WAV PCM", `${(source.buffer.sampleRate / 1000).toFixed(1)}kHz`, formatTime(duration, true), formatMediaBytes(source.file?.size ?? 0)]} />
              <WaveformCanvas peaks={source.peaks} playhead={player.position} selection={selection} duration={duration} onSeek={(r) => { if (r * duration < end) setStart(Number((r * duration).toFixed(3))); else setEnd(Number((r * duration).toFixed(3))); }} />
              <div className="tp-media-row">
                <button type="button" className="tp-pdf-secondary" onClick={() => player.play(start)}>{tw(`${k}.playLabel`)}</button>
                <button type="button" className="tp-pdf-secondary" onClick={player.stop}>{tw(`${k}.stopLabel`)}</button>
              </div>
            </>
          ) : (
            <p className="tp-tool-hint">{tw(`${k}.emptyHint`)}</p>
          )}
        </>
      }
      controls={
        <>
          <div className="tp-media-metric"><span>{tw(`${k}.durationLabel`)}</span><strong>{formatTime(duration, true)}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.selectionLabel`)}</span><strong>{formatTime(cutSeconds, true)}</strong></div>
          <label className="tp-tool-label" htmlFor="audio-trimmer-start">{tw(`${k}.startLabel`)}</label>
          <input id="audio-trimmer-start" className="tp-media-field" type="number" min={0} max={duration} step="0.001" value={start} onChange={(e) => setStart(Number(e.target.value))} />
          <label className="tp-tool-label" htmlFor="audio-trimmer-end">{tw(`${k}.endLabel`)}</label>
          <input id="audio-trimmer-end" className="tp-media-field" type="number" min={0} max={duration} step="0.001" value={end} onChange={(e) => setEnd(Number(e.target.value))} />
          <label className="tp-tool-check" htmlFor="audio-trimmer-snap">
            <input id="audio-trimmer-snap" type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} />
            <span>{tw(`${k}.snapLabel`)}</span>
          </label>
          {busy ? <MediaProgress progress={progress} label={tw(`${k}.progressLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => void run()} disabled={!source.buffer || end <= start} busy={busy} />
        </>
      }
    />
  );
}
