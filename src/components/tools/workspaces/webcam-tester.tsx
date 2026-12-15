"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Camera } from "lucide-react";
import { MediaDownload, MediaShell, downloadMedia } from "./media-workspace-ui";

export default function WebcamTester() {
  const tw = useTranslations("tools");
  const k = "webcam-tester";
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false);
  const [mirror, setMirror] = useState(true);
  const [grid, setGrid] = useState(true);
  const [fps, setFps] = useState(0);
  const [resolution, setResolution] = useState("");
  const [level, setLevel] = useState(0);
  const [snapshot, setSnapshot] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => () => streamRef.current?.getTracks().forEach((track) => track.stop()), []);

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play(); }
      const track = stream.getVideoTracks()[0];
      const settings = track?.getSettings();
      setResolution(`${settings?.width ?? 0} x ${settings?.height ?? 0}`);
      setActive(true);
      setMessage("");

      let frames = 0;
      const counter = window.setInterval(() => { setFps(frames); frames = 0; }, 1000);
      const tick = () => { frames += 1; if (streamRef.current === stream) requestAnimationFrame(tick); };
      tick();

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
        if (streamRef.current === stream) requestAnimationFrame(meter);
        else { window.clearInterval(counter); void context.close(); }
      };
      meter();
    } catch {
      setMessage(tw(`${k}.errorLabel`));
    }
  };

  const stop = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setActive(false);
    setFps(0);
  };

  const snap = () => {
    const video = videoRef.current;
    if (!video || !active) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (mirror) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL("image/png");
    setSnapshot(url);
    downloadMedia(new Blob([awaitFetchBlob(url)], { type: "image/png" }), "webcam-snapshot.png");
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Camera"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => void start()}
      onReset={() => { stop(); setSnapshot(""); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={message || undefined}
      stage={
        <>
          <div style={{ position: "relative", borderRadius: 10, overflow: "hidden", background: "#0b0b14" }}>
            <video ref={videoRef} muted playsInline style={{ width: "100%", display: "block", transform: mirror ? "scaleX(-1)" : undefined }} />
            {grid && active ? <div className="tp-camera-grid" /> : null}
          </div>
          {snapshot ? <img src={snapshot} alt={tw(`${k}.snapshotLabel`)} style={{ width: 180, marginTop: 10, borderRadius: 8 }} /> : <p className="tp-tool-hint">{tw(`${k}.emptyHint`)}</p>}
        </>
      }
      controls={
        <>
          <div className="tp-media-metric"><span>{tw(`${k}.resolutionLabel`)}</span><strong>{resolution || "-"}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.fpsLabel`)}</span><strong>{fps || "-"}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.micLabel`)}</span><strong>{Math.round(level * 100)}%</strong></div>
          <label className="tp-tool-check" htmlFor="webcam-mirror"><input id="webcam-mirror" type="checkbox" checked={mirror} onChange={(e) => setMirror(e.target.checked)} /><span>{tw(`${k}.mirrorLabel`)}</span></label>
          <label className="tp-tool-check" htmlFor="webcam-grid"><input id="webcam-grid" type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /><span>{tw(`${k}.gridLabel`)}</span></label>
          <button type="button" className="tp-pdf-secondary" onClick={() => void start()} disabled={active}>{tw(`${k}.startLabel`)}</button>
          <button type="button" className="tp-pdf-secondary" onClick={stop} disabled={!active}>{tw(`${k}.stopLabel`)}</button>
          <button type="button" className="tp-pdf-secondary" onClick={snap} disabled={!active}>{tw(`${k}.snapshotLabel`)}</button>
        </>
      }
    />
  );
}

function awaitFetchBlob(dataUrl: string): ArrayBuffer {
  const base64 = dataUrl.split(",")[1] ?? "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}
