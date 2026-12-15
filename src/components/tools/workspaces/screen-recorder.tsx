"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Monitor } from "lucide-react";
import { MediaDownload, MediaInfoPill, MediaProgress, MediaShell, downloadMedia, formatMediaBytes } from "./media-workspace-ui";

export default function ScreenRecorder() {
  const tw = useTranslations("tools");
  const k = "screen-recorder";
  const [recording, setRecording] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [withAudio, setWithAudio] = useState(true);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const recorderRef = useRef<MediaRecorder | null>(null);

  useEffect(() => () => { recorderRef.current?.stop(); }, []);

  const begin = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: withAudio });
      for (let n = 3; n > 0; n -= 1) {
        setCountdown(n);
        await new Promise((resolve) => window.setTimeout(resolve, 1000));
      }
      setCountdown(0);
      const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus") ? "video/webm;codecs=vp9,opus" : "video/webm";
      const recorder = new MediaRecorder(stream, { mimeType: mime });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => { if (event.data.size > 0) chunks.push(event.data); };
      recorder.onstop = () => {
        setBlob(new Blob(chunks, { type: mime }));
        stream.getTracks().forEach((track) => track.stop());
      };
      recorder.start(200);
      recorderRef.current = recorder;
      setRecording(true);
      setSeconds(0);
      setBlob(null);
      const timer = window.setInterval(() => setSeconds((value) => value + 0.2), 200);
      recorder.addEventListener("stop", () => window.clearInterval(timer), { once: true });
    } catch {
      setMessage(tw(`${k}.errorLabel`));
    }
  };

  const stop = () => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setRecording(false);
    setProgress(100);
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Monitor"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => setMessage(tw(`${k}.sampleHint`))}
      onReset={() => { stop(); setBlob(null); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={message || undefined}
      stage={
        <>
          <div className="tp-media-progress">
            <div className="tp-media-progress-head"><span>{countdown > 0 ? tw(`${k}.countdownLabel`) : tw(`${k}.statusLabel`)}</span><span>{countdown > 0 ? countdown : recording ? `${seconds.toFixed(1)}s` : "0s"}</span></div>
            <div className="tp-media-progress-track"><span style={{ width: recording ? "72%" : progress ? "100%" : "0%" }} /></div>
          </div>
          {blob ? <MediaInfoPill parts={["WebM", `${seconds.toFixed(1)}s`, formatMediaBytes(blob.size)]} /> : <p className="tp-tool-hint">{tw(`${k}.emptyHint`)}</p>}
        </>
      }
      controls={
        <>
          <div className="tp-media-metric"><span>{tw(`${k}.durationLabel`)}</span><strong>{seconds.toFixed(1)}s</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.sizeLabel`)}</span><strong>{blob ? formatMediaBytes(blob.size) : "-"}</strong></div>
          <label className="tp-tool-check" htmlFor="screen-audio"><input id="screen-audio" type="checkbox" checked={withAudio} onChange={(e) => setWithAudio(e.target.checked)} /><span>{tw(`${k}.audioLabel`)}</span></label>
          <button type="button" className="tp-pdf-secondary" onClick={() => void begin()} disabled={recording}>{tw(`${k}.startLabel`)}</button>
          <button type="button" className="tp-pdf-secondary" onClick={stop} disabled={!recording}>{tw(`${k}.stopLabel`)}</button>
          {recording ? <MediaProgress progress={72} label={tw(`${k}.recordingLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => { if (blob) downloadMedia(blob, "screen-recording.webm"); }} disabled={!blob} />
        </>
      }
    />
  );
}
