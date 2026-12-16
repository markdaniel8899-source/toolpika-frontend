"use client";

import { MediaDropzone } from "./media-dropzone-ui";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { createSampleAudioFile, decodeAudioFile, encodeWav, mergeBuffers } from "./audio-utils.logic";
import { MediaDownload, MediaInfoPill, MediaProgress, MediaShell, downloadMedia, formatTime } from "./media-workspace-ui";

interface Entry { id: number; file: File; buffer: AudioBuffer }

export default function AudioMerger() {
  const tw = useTranslations("tools");
  const k = "audio-merger";
  const [entries, setEntries] = useState<Entry[]>([]);
  const [gap, setGap] = useState("0.5");
  const [crossfade, setCrossfade] = useState(true);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const add = async (files: FileList | undefined) => {
    const list = Array.from(files ?? []);
    if (!list.length) return;
    setBusy(true);
    setMessage("");
    try {
      for (let index = 0; index < list.length; index += 1) {
        const file = list[index];
        if (!file) continue;
        const buffer = await decodeAudioFile(file);
        setEntries((current) => [...current, { id: Date.now() + index, file, buffer }]);
      }
    } catch { setMessage("One of the files could not be decoded."); }
    finally { setBusy(false); }
  };

  const move = (index: number, step: number) => {
    setEntries((current) => {
      const next = [...current];
      const target = index + step;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target] as Entry, next[index] as Entry];
      return next;
    });
  };

  const run = async () => {
    if (entries.length < 2) return;
    setBusy(true);
    setProgress(2);
    setMessage("");
    try {
      const merged = await mergeBuffers(entries.map((entry) => entry.buffer), Number(gap) || 0, crossfade, setProgress);
      setProgress(90);
      const wav = await encodeWav(merged, 16);
      downloadMedia(wav, "merged.wav");
      setMessage(`${entries.length} tracks joined into ${formatTime(merged.duration, true)}`);
    } catch { setMessage("The merge could not be completed."); }
    finally { setBusy(false); setProgress(0); }
  };

  const total = entries.reduce((sum, entry) => sum + entry.buffer.duration, 0);

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Layers"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => void addFilesFromSample()}
      onReset={() => { setEntries([]); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={message || undefined}
      stage={
        <>
          <MediaDropzone
            id="audio-merger-files"
            kind="audio"
            accept="audio/*,.wav,.mp3,.ogg,.m4a"
            multiple
            onFiles={(files) => void add(files)}
            fileName={entries.length ? `${entries.length} tracks queued` : undefined}
            onChange={() => {}}
          />
          {entries.length ? (
            <>
              <MediaInfoPill parts={[`${entries.length} tracks`, formatTime(total, true)]} />
              <ul className="tp-tool-list" style={{ maxHeight: 320 }}>
                {entries.map((entry, index) => (
                  <li key={entry.id} className="tp-tool-row">
                    <span className="truncate">{index + 1}. {entry.file.name}</span>
                    <span className="flex items-center gap-1">
                      <button type="button" aria-label="Move up" onClick={() => move(index, -1)}><ArrowUp className="h-3.5 w-3.5" /></button>
                      <button type="button" aria-label="Move down" onClick={() => move(index, 1)}><ArrowDown className="h-3.5 w-3.5" /></button>
                      <button type="button" aria-label="Remove" onClick={() => setEntries((current) => current.filter((item) => item.id !== entry.id))}><X className="h-3.5 w-3.5" /></button>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="tp-tool-hint">{tw(`${k}.emptyHint`)}</p>}
        </>
      }
      controls={
        <>
          <div className="tp-media-metric"><span>{tw(`${k}.tracksLabel`)}</span><strong>{entries.length}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.totalLabel`)}</span><strong>{formatTime(total, true)}</strong></div>
          <label className="tp-tool-label" htmlFor="audio-merger-gap">{tw(`${k}.gapLabel`)}</label>
          <input id="audio-merger-gap" className="tp-media-field" type="number" min={0} max={3} step="0.1" value={gap} onChange={(e) => setGap(e.target.value)} />
          <label className="tp-tool-check" htmlFor="audio-merger-cross">
            <input id="audio-merger-cross" type="checkbox" checked={crossfade} onChange={(e) => setCrossfade(e.target.checked)} />
            <span>{tw(`${k}.crossfadeLabel`)}</span>
          </label>
          {busy ? <MediaProgress progress={progress || 40} label={tw(`${k}.progressLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => void run()} disabled={entries.length < 2} busy={busy} />
        </>
      }
    />
  );

  async function addFilesFromSample() {
    const sample = createSampleAudioFile();
    const buffer = await decodeAudioFile(sample);
    setEntries((current) => [...current, { id: Date.now(), file: sample, buffer }]);
    setMessage("");
  }
}
