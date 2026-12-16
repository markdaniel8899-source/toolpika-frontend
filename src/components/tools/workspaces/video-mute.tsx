"use client";

import { MediaDropzone } from "./media-dropzone-ui";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Volume2 } from "lucide-react";
import { MediaDownload, MediaInfoPill, MediaProgress, MediaShell, downloadMedia, formatTime } from "./media-workspace-ui";
import { VideoStage, createSampleVideoFile, useVideoSource } from "./video-workspace-ui";
import { recordVideoRange } from "./video-utils.logic";

export default function VideoMute() {
  const tw = useTranslations("tools");
  const k = "video-mute";
  const video = useVideoSource();
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const run = async () => {
    if (!video.info) return;
    setBusy(true); setProgress(0); setMessage("");
    try {
      const blob = await recordVideoRange(video.info, 0, video.info.duration, { mute: true, onProgress: setProgress });
      downloadMedia(blob, "muted.webm");
      setMessage(tw(`${k}.savedLabel`));
    } catch { setMessage(tw(`${k}.errorLabel`)); }
    finally { setBusy(false); setProgress(0); }
  };

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Volume2"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => void createSampleVideoFile().then((f) => void video.load(f))}
      onReset={() => { video.clear(); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={video.error || message || undefined}
      stage={
        <>
          <MediaDropzone id="video-mute-file" kind="video" fileName={video.file?.name} onChange={(f) => void video.load(f)} />
          <VideoStage info={video.info} time={0} />
          {video.info ? (
            <>
              <MediaInfoPill parts={[`${video.info.width}x${video.info.height}`, formatTime(video.info.duration, true)]} />
              <div className="tp-media-metric"><span>{tw(`${k}.audioTrackLabel`)}</span><strong>{tw(`${k}.audioTrackValue`)}</strong></div>
            </>
          ) : null}
        </>
      }
      controls={
        <>
          <div className="tp-media-metric"><span>{tw(`${k}.streamLabel`)}</span><strong>WebM VP9</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.verifyLabel`)}</span><strong>{tw(`${k}.verifyValue`)}</strong></div>
          {busy ? <MediaProgress progress={progress} label={tw(`${k}.progressLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => void run()} disabled={!video.info} busy={busy} />
        </>
      }
    />
  );
}
