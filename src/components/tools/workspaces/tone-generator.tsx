"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { AudioLines } from "lucide-react";
import { encodeWav, generateTone, noteName, yieldToUI } from "./audio-utils.logic";
import { MediaDownload, MediaInfoPill, MediaProgress, MediaShell, downloadMedia } from "./media-workspace-ui";
import { WaveformCanvas } from "./audio-workspace-ui";
import { waveformPeaks } from "./audio-utils.logic";

export default function ToneGenerator() {
  const tw = useTranslations("tools");
  const k = "tone-generator";
  const [wave, setWave] = useState<"sine" | "square" | "triangle" | "sawtooth">("sine");
  const [frequency, setFrequency] = useState("440");
  const [sweep, setSweep] = useState("");
  const [volume, setVolume] = useState("0.5");
  const [seconds, setSeconds] = useState("5");
  const [peaks, setPeaks] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");

  const note = Number(frequency) > 0 ? noteName(Number(frequency)) : "-";

  const preview = () => {
    const buffer = generateTone(Number(frequency) || 440, Number(sweep) || Number(frequency) || 440, Math.min(10, Number(seconds) || 5), wave, Number(volume) || 0.5);
    setPeaks(waveformPeaks(buffer));
    setMessage(tw(`${k}.previewLabel`));
  };

  const run = async () => {
    setBusy(true); setProgress(8); setMessage("");
    try {
      await yieldToUI();
      const buffer = generateTone(Number(frequency) || 440, Number(sweep) || Number(frequency) || 440, Math.max(0.1, Number(seconds) || 5), wave, Number(volume) || 0.5);
      setPeaks(waveformPeaks(buffer));
      setProgress(52);
      const wav = await encodeWav(buffer, 16, setProgress);
      downloadMedia(wav, `${wave}-${Math.round(Number(frequency) || 440)}hz.wav`);
      setMessage(tw(`${k}.savedLabel`));
    } catch { setMessage(tw(`${k}.errorLabel`)); }
    finally { setBusy(false); setProgress(0); }
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="AudioLines"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => { setFrequency("440"); setSweep(""); setWave("sine"); preview(); }}
      onReset={() => { setFrequency("440"); setSweep(""); setVolume("0.5"); setSeconds("5"); setPeaks([]); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={message || undefined}
      stage={
        <>
          <MediaInfoPill parts={["44.1kHz", "16-bit PCM", `${note} ${frequency}Hz`]} />
          {peaks.length ? <WaveformCanvas peaks={peaks} /> : <p className="tp-tool-hint">{tw(`${k}.emptyHint`)}</p>}
          <p className="tp-tool-hint">{tw(`${k}.noteHint`, { note })}</p>
        </>
      }
      controls={
        <>
          <label className="tp-tool-label" htmlFor="tone-wave">{tw(`${k}.waveLabel`)}</label>
          <select id="tone-wave" className="tp-media-field" value={wave} onChange={(e) => setWave(e.target.value as typeof wave)}>
            <option value="sine">{tw(`${k}.sineLabel`)}</option>
            <option value="square">{tw(`${k}.squareLabel`)}</option>
            <option value="triangle">{tw(`${k}.triangleLabel`)}</option>
            <option value="sawtooth">{tw(`${k}.sawtoothLabel`)}</option>
          </select>
          <label className="tp-tool-label" htmlFor="tone-frequency">{tw(`${k}.frequencyLabel`)}</label>
          <input id="tone-frequency" className="tp-media-field" type="number" min={20} max={20000} value={frequency} onChange={(e) => setFrequency(e.target.value)} />
          <label className="tp-tool-label" htmlFor="tone-sweep">{tw(`${k}.sweepLabel`)}</label>
          <input id="tone-sweep" className="tp-media-field" type="number" min={20} max={20000} placeholder={tw(`${k}.sweepPlaceholder`)} value={sweep} onChange={(e) => setSweep(e.target.value)} />
          <label className="tp-tool-label" htmlFor="tone-volume">{tw(`${k}.volumeLabel`)}</label>
          <input id="tone-volume" className="tp-media-field" type="number" min={0} max={1} step="0.05" value={volume} onChange={(e) => setVolume(e.target.value)} />
          <label className="tp-tool-label" htmlFor="tone-seconds">{tw(`${k}.secondsLabel`)}</label>
          <input id="tone-seconds" className="tp-media-field" type="number" min={0.5} max={60} step="0.5" value={seconds} onChange={(e) => setSeconds(e.target.value)} />
          <button type="button" className="tp-pdf-secondary" onClick={preview}>{tw(`${k}.previewLabel`)}</button>
          {busy ? <MediaProgress progress={progress} label={tw(`${k}.progressLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => void run()} busy={busy} />
        </>
      }
    />
  );
}
