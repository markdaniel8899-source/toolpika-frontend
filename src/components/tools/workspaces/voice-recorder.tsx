"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Mic } from "lucide-react";
import { decodeAudioFile, encodeWav } from "./audio-utils.logic";
import { MediaDownload, MediaInfoPill, MediaProgress, MediaShell, downloadMedia, formatMediaBytes, formatTime } from "./media-workspace-ui";

export default function VoiceRecorder() {
  const tw = useTranslations("tools");
  const k = "voice-recorder";
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [wav, setWav] = useState<Blob | null>(null);
  const [echo, setEcho] = useState(true);
  const [noise, setNoise] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    recorderRef.current?.stop();
  }, []);

  const start = async () => {
    setMessage("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: echo, noiseSuppression: noise },
      });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
      recorder.onstop = () => {
        setBlob(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
        stream.getTracks().forEach((track) => track.stop());
      };
      recorder.start(200);
      recorderRef.current = recorder;
      setRecording(true);
      setPaused(false);
      setSeconds(0);
      setWav(null);
      timerRef.current = window.setInterval(() => setSeconds((value) => value + 0.2), 200);

      const Ctx = window.AudioContext;
      const context = new Ctx();
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      context.createMediaStreamSource(stream).connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const meter = () => {
        analyser.getByteTimeDomainData(data);
        let peak = 0;
        for (const sample of data) peak = Math.max(peak, Math.abs(sample - 128) / 128);
        setLevel(peak);
        if (recorderRef.current === recorder) requestAnimationFrame(meter);
        else void context.close();
      };
      meter();
    } catch {
      setMessage(tw(`${k}.micError`));
    }
  };

  const pause = () => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    if (recorder.state === "recording") { recorder.pause(); setPaused(true); }
    else { recorder.resume(); setPaused(false); }
  };

  const stop = () => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false);
    setPaused(false);
    if (timerRef.current) window.clearInterval(timerRef.current);
  };

  const makeWav = async () => {
    if (!blob) return;
    setBusy(true); setProgress(10); setMessage("");
    try {
      const decoded = await decodeAudioFile(new File([blob], "recording.webm", { type: blob.type }), setProgress);
      setProgress(70);
      const encoded = await encodeWav(decoded, 16, setProgress);
      setWav(encoded);
      setMessage(tw(`${k}.readyLabel`));
    } catch { setMessage(tw(`${k}.errorLabel`)); }
    finally { setBusy(false); setProgress(0); }
  };

  const download = () => {
    if (blob) downloadMedia(wav ?? blob, wav ? "recording.wav" : "recording.webm");
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Mic"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => setMessage(tw(`${k}.sampleHint`))}
      onReset={() => { stop(); setBlob(null); setWav(null); setSeconds(0); setLevel(0); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={message || undefined}
      stage={
        <>
          <div className="tp-media-row">
            <button type="button" className="tp-pdf-secondary" onClick={() => void start()} disabled={recording}>{tw(`${k}.startLabel`)}</button>
            <button type="button" className="tp-pdf-secondary" onClick={pause} disabled={!recording}>{paused ? tw(`${k}.resumeLabel`) : tw(`${k}.pauseLabel`)}</button>
            <button type="button" className="tp-pdf-secondary" onClick={stop} disabled={!recording}>{tw(`${k}.stopLabel`)}</button>
          </div>
          <div className="tp-media-progress" style={{ marginTop: 14 }}>
            <div className="tp-media-progress-head"><span>{tw(`${k}.micLevelLabel`)}</span><span>{Math.round(level * 100)}%</span></div>
            <div className="tp-media-progress-track"><span style={{ width: `${Math.round(level * 100)}%` }} /></div>
          </div>
          {blob ? <MediaInfoPill parts={["WebM", formatTime(seconds, true), formatMediaBytes(blob.size)]} /> : <p className="tp-tool-hint">{tw(`${k}.emptyHint`)}</p>}
        </>
      }
      controls={
        <>
          <div className="tp-media-metric"><span>{tw(`${k}.durationLabel`)}</span><strong>{formatTime(seconds, true)}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.levelLabel`)}</span><strong>{Math.round(level * 100)}%</strong></div>
          <label className="tp-tool-check" htmlFor="voice-echo"><input id="voice-echo" type="checkbox" checked={echo} onChange={(e) => setEcho(e.target.checked)} /><span>{tw(`${k}.echoLabel`)}</span></label>
          <label className="tp-tool-check" htmlFor="voice-noise"><input id="voice-noise" type="checkbox" checked={noise} onChange={(e) => setNoise(e.target.checked)} /><span>{tw(`${k}.noiseLabel`)}</span></label>
          <button type="button" className="tp-pdf-secondary" onClick={() => void makeWav()} disabled={!blob || busy}>{tw(`${k}.wavLabel`)}</button>
          {busy ? <MediaProgress progress={progress} label={tw(`${k}.progressLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={download} disabled={!blob} busy={busy} />
        </>
      }
    />
  );
}
