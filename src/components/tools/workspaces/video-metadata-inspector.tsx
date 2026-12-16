"use client";

import { MediaDropzone } from "./media-dropzone-ui";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Info } from "lucide-react";
import { MediaInfoPill, MediaShell, formatMediaBytes, formatTime } from "./media-workspace-ui";
import { VideoStage, createSampleVideoFile, useVideoSource } from "./video-workspace-ui";
import { aspectLabel, containerBrand, estimateBitrate } from "./video-utils.logic";

export default function VideoMetadataInspector() {
  const tw = useTranslations("tools");
  const k = "video-metadata-inspector";
  const video = useVideoSource();
  const [brand, setBrand] = useState("");

  const load = async (file: File | undefined) => {
    if (!file) return;
    const bytes = new Uint8Array(await file.slice(0, 64).arrayBuffer());
    setBrand(containerBrand(bytes));
    await video.load(file);
  };

  const info = useMemo(() => {
    if (!video.info) return null;
    const width = video.info.width;
    const height = video.info.height;
    return {
      resolution: `${width} x ${height}`,
      aspect: aspectLabel(width, height),
      duration: formatTime(video.info.duration, true),
      bitrate: `${estimateBitrate(video.file?.size ?? 0, video.info.duration).toFixed(2)} Mbps`,
    };
  }, [video.info, video.file]);

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Info"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => void createSampleVideoFile().then((f) => void load(f))}
      onReset={() => { video.clear(); setBrand(""); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={video.error || undefined}
      stage={
        <>
          <MediaDropzone id="video-metadata-file" kind="video" fileName={video.file?.name} onChange={(f) => void load(f)} />
          <VideoStage info={video.info} time={0} />
          {info ? <MediaInfoPill parts={[brand || "VIDEO", info.resolution, info.duration, formatMediaBytes(video.file?.size ?? 0)]} /> : <p className="tp-tool-hint">{tw(`${k}.emptyHint`)}</p>}
        </>
      }
      controls={
        <>
          <div className="tp-media-metric"><span>{tw(`${k}.brandLabel`)}</span><strong>{brand || "-"}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.resolutionLabel`)}</span><strong>{info?.resolution ?? "-"}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.aspectLabel`)}</span><strong>{info?.aspect ?? "-"}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.durationLabel`)}</span><strong>{info?.duration ?? "-"}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.bitrateLabel`)}</span><strong>{info?.bitrate ?? "-"}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.videoTrackLabel`)}</span><strong>{tw(`${k}.videoTrackValue`)}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.audioTrackLabel`)}</span><strong>{tw(`${k}.audioTrackValue`)}</strong></div>
          <p className="tp-tool-hint">{tw(`${k}.hint`)}</p>
        </>
      }
    />
  );
}
