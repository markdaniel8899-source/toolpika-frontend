"use client";

import { MediaDropzone } from "./media-dropzone-ui";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Scissors } from "lucide-react";
import { createSampleAudioFile, encodeWav, findSilence, removeRanges } from "./audio-utils.logic";
import { MediaInfoPill, MediaDownload, MediaProgress, MediaShell, downloadMedia, formatTime } from "./media-workspace-ui";
import { useAudioSource } from "./audio-workspace-ui";
import { AudioTimeline } from "./audio-timeline-ui";

export default function AudioSilenceRemover() {
  const tw = useTranslations("tools");
  const k = "audio-silence-remover";
  const source = useAudioSource();
  const [threshold, setThreshold] = useState("-40");
  const [minimum, setMinimum] = useState("0.5");
  const [ranges, setRanges] = useState<{ start: number; end: number }[]>([]);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [playhead, setPlayhead] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const duration = source.buffer?.duration ?? 0;
  const saved = ranges.reduce((sum, range) => sum + (range.end - range.start), 0);

  const scan = async () => {
    if (!source.buffer) return;
    setBusy(true); setProgress(0); setMessage("");
    try {
      const found = await findSilence(source.buffer, Number(threshold) || -40, Number(minimum) || 0.5, setProgress);
      setRanges(found);
      setMessage(`${found.length} silent gaps found`);
    } catch { setMessage(tw(`${k}.errorLabel`)); }
    finally { setBusy(false); setProgress(0); }
  };

  const run = async () => {
    if (!source.buffer || ranges.length === 0) return;
    setBusy(true); setProgress(30); setMessage("");
    try {
      const kept = removeRanges(source.buffer, ranges);
      setProgress(72);
      const wav = await encodeWav(kept, 16, setProgress);
      downloadMedia(wav, "silence-removed.wav");
      setMessage(tw(`${k}.savedLabel`));
    } catch { setMessage(tw(`${k}.errorLabel`)); }
    finally { setBusy(false); setProgress(0); }
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Scissors"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => void source.load(createSampleAudioFile())}
      onReset={() => { source.clear(); setRanges([]); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={source.error || message || undefined}
      stage={
        <>
          <MediaDropzone id="audio-silence-file" kind="audio" accept="audio/*,.wav,.mp3,.ogg,.m4a" fileName={source.file?.name} onChange={(f) => { void source.load(f); setRanges([]); setSelection({ start: 0, end: 0 }); }} />
          {source.buffer ? (
            <>
              <MediaInfoPill parts={[formatTime(duration, true), `${ranges.length} gaps`]} />
              <AudioTimeline
                peaks={source.peaks}
                duration={duration}
                selection={selection}
                onSelectionChange={setSelection}
                playhead={playhead}
                onPlayheadChange={setPlayhead}
                zoom={zoom}
                onZoomChange={setZoom}
                highlight={ranges}
              />
            </>
          ) : <p className="tp-tool-hint">{tw(`${k}.emptyHint`)}</p>}
        </>
      }
      controls={
        <>
          <label className="tp-tool-label" htmlFor="audio-silence-threshold">{tw(`${k}.thresholdLabel`)}</label>
          <input id="audio-silence-threshold" className="tp-media-field" type="number" min={-80} max={-10} step="1" value={threshold} onChange={(e) => setThreshold(e.target.value)} />
          <label className="tp-tool-label" htmlFor="audio-silence-min">{tw(`${k}.minLabel`)}</label>
          <input id="audio-silence-min" className="tp-media-field" type="number" min={0.1} max={10} step="0.1" value={minimum} onChange={(e) => setMinimum(e.target.value)} />
          <button type="button" className="tp-pdf-secondary" onClick={() => void scan()} disabled={!source.buffer || busy}>{tw(`${k}.scanLabel`)}</button>
          <div className="tp-media-metric"><span>{tw(`${k}.savedLabel`)}</span><strong>{formatTime(saved, true)}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.gapsLabel`)}</span><strong>{ranges.length}</strong></div>
          {busy ? <MediaProgress progress={progress} label={tw(`${k}.progressLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => void run()} disabled={ranges.length === 0} busy={busy} />
        </>
      }
    />
  );
}
