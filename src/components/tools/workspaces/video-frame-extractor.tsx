"use client";

import { MediaDropzone } from "./media-dropzone-ui";
import { ProtoSelect } from "@/components/tools/proto-calculator-card";
import { useState } from "react";
import { useTranslations } from "next-intl";
import JSZip from "jszip";
import { Image as ImageIcon } from "lucide-react";
import { MediaDownload, MediaInfoPill, MediaProgress, MediaShell, downloadMedia, formatTime } from "./media-workspace-ui";
import { VideoStage, createSampleVideoFile, useVideoSource } from "./video-workspace-ui";
import { captureFrame, seekVideo } from "./video-utils.logic";

export default function VideoFrameExtractor() {
  const tw = useTranslations("tools");
  const k = "video-frame-extractor";
  const video = useVideoSource();
  const [time, setTime] = useState(0);
  const [interval, setIntervalSeconds] = useState("1");
  const [format, setFormat] = useState<"png" | "jpeg">("png");
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const grab = async () => {
    if (!video.info) return;
    setBusy(true); setProgress(10); setMessage("");
    try {
      const blob = await captureFrame(video.info.video, time, format === "png" ? "image/png" : "image/jpeg", 0.92);
      downloadMedia(blob, `frame-${time.toFixed(2)}.${format === "png" ? "png" : "jpg"}`);
      setMessage(tw(`${k}.savedLabel`));
    } catch { setMessage(tw(`${k}.errorLabel`)); }
    finally { setBusy(false); setProgress(0); }
  };

  const burst = async () => {
    if (!video.info) return;
    setBusy(true); setProgress(0); setMessage("");
    try {
      const zip = new JSZip();
      const step = Math.max(0.1, Number(interval) || 1);
      const count = Math.max(1, Math.ceil(video.info.duration / step));
      for (let index = 0; index < count; index += 1) {
        const at = Math.min(video.info.duration - 0.01, index * step);
        const blob = await captureFrame(video.info.video, at, format === "png" ? "image/png" : "image/jpeg", 0.9);
        zip.file(`frame-${String(index).padStart(4, "0")}.${format === "png" ? "png" : "jpg"}`, blob);
        setProgress(Math.round(((index + 1) / count) * 100));
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      const archive = await zip.generateAsync({ type: "blob" });
      downloadMedia(archive, "frames.zip");
      setMessage(`${count} frames saved`);
    } catch { setMessage(tw(`${k}.errorLabel`)); }
    finally { setBusy(false); setProgress(0); }
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Image"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => void createSampleVideoFile().then((f) => void video.load(f))}
      onReset={() => { video.clear(); setTime(0); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={video.error || message || undefined}
      stage={
        <>
          <MediaDropzone id="video-frame-file" kind="video" fileName={video.file?.name} onChange={(f) => void video.load(f)} />
          <VideoStage info={video.info} time={time} onSeek={setTime} />
          {video.info ? <MediaInfoPill parts={[`${video.info.width}x${video.info.height}`, formatTime(video.info.duration, true)]} /> : null}
        </>
      }
      controls={
        <>
          <div className="tp-media-metric"><span>{tw(`${k}.positionLabel`)}</span><strong>{formatTime(time, true)}</strong></div>
          <label className="tp-tool-label" htmlFor="video-frame-format">{tw(`${k}.formatLabel`)}</label>
          <ProtoSelect id="video-frame-format" value={format} options={[{ value: "png", label: "PNG" }, { value: "jpeg", label: "JPG" }]} onChange={(value) => setFormat(value as "png" | "jpeg")} />
          <label className="tp-tool-label" htmlFor="video-frame-interval">{tw(`${k}.intervalLabel`)}</label>
          <input id="video-frame-interval" className="tp-media-field" type="number" min={0.1} step={0.1} value={interval} onChange={(e) => setIntervalSeconds(e.target.value)} />
          <button type="button" className="tp-pdf-secondary" onClick={() => void grab()} disabled={!video.info || busy}>
            <ImageIcon className="h-3.5 w-3.5" /> {tw(`${k}.grabLabel`)}
          </button>
          <button type="button" className="tp-pdf-secondary" onClick={() => void burst()} disabled={!video.info || busy}>{tw(`${k}.burstLabel`)}</button>
          {busy ? <MediaProgress progress={progress} label={tw(`${k}.progressLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => void burst()} disabled={!video.info} busy={busy} />
        </>
      }
    />
  );
}
