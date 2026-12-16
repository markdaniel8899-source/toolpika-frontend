"use client";

import { MediaDropzone } from "./media-dropzone-ui";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { TrendingUp } from "lucide-react";
import { applyFade, createSampleAudioFile, encodeWav } from "./audio-utils.logic";
import { MediaInfoPill, MediaDownload, MediaProgress, MediaShell, downloadMedia, formatTime } from "./media-workspace-ui";
import { WaveformCanvas, useAudioSource } from "./audio-workspace-ui";

export default function AudioFadeEditor() {
  const tw = useTranslations("tools");
  const k = "audio-fade-editor";
  const source = useAudioSource();
  const [fadeIn, setFadeIn] = useState("1");
  const [fadeOut, setFadeOut] = useState("1.5");
  const [curve, setCurve] = useState<"linear" | "exponential">("linear");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");

  const run = async () => {
    if (!source.buffer) return;
    setBusy(true); setProgress(8); setMessage("");
    try {
      const faded = applyFade(source.buffer, Number(fadeIn) || 0, Number(fadeOut) || 0, curve === "exponential");
      setProgress(60);
      const wav = await encodeWav(faded, 16, setProgress);
      downloadMedia(wav, "faded.wav");
      setMessage(tw(`${k}.savedLabel`));
    } catch { setMessage(tw(`${k}.errorLabel`)); }
    finally { setBusy(false); setProgress(0); }
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="TrendingUp"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => void source.load(createSampleAudioFile())}
      onReset={() => { source.clear(); setFadeIn("1"); setFadeOut("1.5"); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={source.error || message || undefined}
      stage={
        <>
          <MediaDropzone id="audio-fade-file" kind="audio" accept="audio/*,.wav,.mp3,.ogg,.m4a" fileName={source.file?.name} onChange={(f) => void source.load(f)} />
          {source.buffer ? (
            <>
              <MediaInfoPill parts={[`${(source.buffer.sampleRate / 1000).toFixed(1)}kHz`, formatTime(source.buffer.duration, true)]} />
              <div style={{ position: "relative" }}>
                <WaveformCanvas peaks={source.peaks} />
                <div style={{ position: "absolute", inset: 0, pointerEvents: "none", background: `linear-gradient(90deg, rgba(239,68,68,.18) 0 ${((Number(fadeIn) || 0) / source.buffer.duration) * 100}%, transparent 0 ${100 - ((Number(fadeOut) || 0) / source.buffer.duration) * 100}%, rgba(239,68,68,.18) 0 100%)` }} />
              </div>
            </>
          ) : <p className="tp-tool-hint">{tw(`${k}.emptyHint`)}</p>}
        </>
      }
      controls={
        <>
          <label className="tp-tool-label" htmlFor="audio-fade-in">{tw(`${k}.fadeInLabel`)}</label>
          <input id="audio-fade-in" className="tp-media-field" type="number" min={0} max={30} step="0.1" value={fadeIn} onChange={(e) => setFadeIn(e.target.value)} />
          <label className="tp-tool-label" htmlFor="audio-fade-out">{tw(`${k}.fadeOutLabel`)}</label>
          <input id="audio-fade-out" className="tp-media-field" type="number" min={0} max={30} step="0.1" value={fadeOut} onChange={(e) => setFadeOut(e.target.value)} />
          <label className="tp-tool-label" htmlFor="audio-fade-curve">{tw(`${k}.curveLabel`)}</label>
          <select id="audio-fade-curve" className="tp-media-field" value={curve} onChange={(e) => setCurve(e.target.value as "linear" | "exponential")}>
            <option value="linear">{tw(`${k}.linearLabel`)}</option>
            <option value="exponential">{tw(`${k}.exponentialLabel`)}</option>
          </select>
          {busy ? <MediaProgress progress={progress} label={tw(`${k}.progressLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => void run()} disabled={!source.buffer} busy={busy} />
        </>
      }
    />
  );
}
