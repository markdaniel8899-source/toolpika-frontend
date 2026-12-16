"use client";

import { MediaDropzone } from "./media-dropzone-ui";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Volume2 } from "lucide-react";
import { analyzeLevels, applyGain, createSampleAudioFile, dbToGain, encodeWav } from "./audio-utils.logic";
import { MediaInfoPill, MediaDownload, MediaProgress, MediaShell, downloadMedia, formatTime } from "./media-workspace-ui";
import { WaveformCanvas, useAudioSource } from "./audio-workspace-ui";

export default function AudioVolumeBooster() {
  const tw = useTranslations("tools");
  const k = "audio-volume-booster";
  const source = useAudioSource();
  const [gain, setGain] = useState("6");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");

  const levels = useMemo(() => (source.buffer ? analyzeLevels(source.buffer) : null), [source.buffer]);
  const targetGain = dbToGain(Number(gain) || 0);
  const outputPeak = levels ? levels.peak * targetGain : 0;
  const outputPeakDb = outputPeak > 0 ? 20 * Math.log10(Math.min(1, outputPeak)) : -120;
  const clipping = outputPeak >= 0.999;

  const run = async () => {
    if (!source.buffer) return;
    setBusy(true);
    setProgress(5);
    setMessage("");
    try {
      const boosted = applyGain(source.buffer, targetGain);
      setProgress(55);
      const wav = await encodeWav(boosted, 16, setProgress);
      downloadMedia(wav, "volume-adjusted.wav");
      setMessage(tw(`${k}.savedLabel`));
    } catch { setMessage(tw(`${k}.errorLabel`)); }
    finally { setBusy(false); setProgress(0); }
  };

  const normalize = () => {
    if (!levels || levels.peak <= 0) return;
    const wanted = dbToGain(-1) / levels.peak;
    setGain((20 * Math.log10(wanted)).toFixed(1));
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Volume2"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => void source.load(createSampleAudioFile())}
      onReset={() => { source.clear(); setGain("6"); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={source.error || message || undefined}
      stage={
        <>
          <MediaDropzone id="audio-volume-file" kind="audio" accept="audio/*,.wav,.mp3,.ogg,.m4a" fileName={source.file?.name} onChange={(f) => void source.load(f)} />
          {source.buffer ? (
            <>
              <MediaInfoPill parts={[`${(source.buffer.sampleRate / 1000).toFixed(1)}kHz`, `${source.buffer.numberOfChannels}ch`, formatTime(source.buffer.duration, true)]} />
              <WaveformCanvas peaks={source.peaks} />
            </>
          ) : <p className="tp-tool-hint">{tw(`${k}.emptyHint`)}</p>}
        </>
      }
      controls={
        <>
          <div className="tp-media-metric"><span>{tw(`${k}.inputPeakLabel`)}</span><strong>{levels ? `${levels.peakDb.toFixed(1)} dB` : "-"}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.inputRmsLabel`)}</span><strong>{levels ? `${levels.rmsDb.toFixed(1)} dB` : "-"}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.outputPeakLabel`)}</span><strong style={{ color: clipping ? "#ef4444" : undefined }}>{levels ? `${outputPeakDb.toFixed(1)} dB` : "-"}</strong></div>
          {clipping ? <ToolClip /> : null}
          <label className="tp-tool-label" htmlFor="audio-volume-gain">{tw(`${k}.gainLabel`)}</label>
          <input id="audio-volume-gain" className="tp-media-field" type="number" min={-20} max={24} step="0.5" value={gain} onChange={(e) => setGain(e.target.value)} />
          <button type="button" className="tp-pdf-secondary" onClick={normalize} disabled={!levels}>{tw(`${k}.normalizeLabel`)}</button>
          {busy ? <MediaProgress progress={progress} label={tw(`${k}.progressLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => void run()} disabled={!source.buffer} busy={busy} />
        </>
      }
    />
  );
}

function ToolClip() {
  const tw = useTranslations("tools");
  return <p className="tp-tool-hint" style={{ color: "#ef4444" }}><Volume2 className="inline h-3 w-3" /> {tw("audio-volume-booster.clippingLabel")}</p>;
}
