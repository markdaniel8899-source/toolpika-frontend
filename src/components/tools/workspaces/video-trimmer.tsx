"use client";

import { MediaDropzone } from "./media-dropzone-ui";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Scissors } from "lucide-react";
import { MediaDownload, MediaInfoPill, MediaProgress, MediaShell, downloadMedia, formatTime } from "./media-workspace-ui";
import { VideoStage, createSampleVideoFile, useVideoSource } from "./video-workspace-ui";
import { recordVideoRange } from "./video-utils.logic";

export default function VideoTrimmer() {
  const tw = useTranslations("tools");
  const k = "video-trimmer";
  const video = useVideoSource();
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = async (file: File | undefined) => {
    await video.load(file);
    setStart(0);
    setEnd(0);
  };

  useEffect(() => {
    if (video.info) setEnd(video.info.duration);
  }, [video.info]);

  const run = async () => {
    if (!video.info || end <= start) return;
    setBusy(true); setProgress(0); setMessage("");
    try {
      const blob = await recordVideoRange(video.info, start, end, { onProgress: setProgress });
      downloadMedia(blob, "clip.webm");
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
      onSample={() => void createSampleVideoFile().then((f) => void load(f))}
      onReset={() => { video.clear(); setStart(0); setEnd(0); setMessage(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={video.error || message || undefined}
      stage={
        <>
          <MediaDropzone id="video-trim-file" kind="video" fileName={video.file?.name} onChange={(f) => void load(f)} />
          <VideoStage info={video.info} time={start} onSeek={setStart} />
          {video.info ? <MediaInfoPill parts={[`${video.info.width}x${video.info.height}`, formatTime(video.info.duration, true)]} /> : null}
        </>
      }
      controls={
        <>
          <div className="tp-media-metric"><span>{tw(`${k}.clipLabel`)}</span><strong>{formatTime(Math.max(0, end - start), true)}</strong></div>
          <label className="tp-tool-label" htmlFor="video-trim-start">{tw(`${k}.startLabel`)}</label>
          <input id="video-trim-start" className="tp-media-field" type="number" min={0} step="0.01" value={start} onChange={(e) => setStart(Number(e.target.value))} />
          <label className="tp-tool-label" htmlFor="video-trim-end">{tw(`${k}.endLabel`)}</label>
          <input id="video-trim-end" className="tp-media-field" type="number" min={0} step="0.01" value={end} onChange={(e) => setEnd(Number(e.target.value))} />
          {busy ? <MediaProgress progress={progress} label={tw(`${k}.progressLabel`)} /> : null}
          <MediaDownload label={tw(`${k}.downloadLabel`)} onClick={() => void run()} disabled={!video.info || end <= start} busy={busy} />
        </>
      }
    />
  );
}
