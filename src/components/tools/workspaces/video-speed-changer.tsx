"use client";

import { MediaDropzone } from "./media-dropzone-ui";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Gauge } from "lucide-react";
import { MediaDownload, MediaInfoPill, MediaProgress, MediaShell, downloadMedia, formatTime } from "./media-workspace-ui";
import { VideoStage, createSampleVideoFile, useVideoSource } from "./video-workspace-ui";
import { recordVideoRange } from "./video-utils.logic";

export default function VideoSpeedChanger() {
  const tw = useTranslations("tools");
  const k = "video-speed-changer";
  const video = useVideoSource();
  const [speed, setSpeed] = useState(1);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const output = (video.info?.duration ?? 0) / speed;

  const run = async () => {
    if (!video.info) return;
    setBusy(true); setProgress(0); setMessage("");
    try {
      const blob = await recordVideoRange(video.info, 0, video.info.duration, { speed, onProgress: setProgress });
      downloadMedia(blob, `video-${speed}x.webm`);
      setMessage(tw(`${k}.savedLabel`));
    } catch { setMessage(tw(`${k}.errorLabel`)); }
    finally { setBusy(false); setProgress(0); }
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Gauge"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => void createSampleVideoFile().then((f) => void video.load(f))}
      onReset={() => { video.clear(); setSpeed(1); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={video.error || message || undefined}
      stage={
        <>
          <MediaDropzone id="video-speed-file" kind="video" fileName={video.file?.name} onChange={(f) => void video.load(f)} />
          <VideoStage info={video.info} time={0} />
          {video.info ? <MediaInfoPill parts={[`${video.info.width}x${video.info.height}`, `${speed}x`]} /> : null}
        </>
      }
      controls={
        <>
          <div className="tp-media-metric"><span>{tw(`${k}.inputLabel`)}</span><strong>{formatTime(video.info?.duration ?? 0, true)}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.outputLabel`)}</span><strong>{formatTime(output, true)}</strong></div>
          <label className="tp-tool-label" htmlFor="video-speed-rate">{tw(`${k}.rateLabel`)}</label>
          <input id="video-speed-rate" className="tp-media-field" type="number" min={0.25} max={4} step="0.25" value={speed} onChange={(e) => setSpeed(Number(e.target.value) || 1)} />
          <div className="tp-media-row">
            {[0.25, 0.5, 2, 4].map((value) => (
              <button key={value} type="button" className="tp-pdf-secondary" onClick={() => setSpeed(value)}>{value}x</button>
            ))}
          </div>
          {busy ? <MediaProgress progress={progress} label={tw(`${k}.progressLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => void run()} disabled={!video.info} busy={busy} />
        </>
      }
    />
  );
}
