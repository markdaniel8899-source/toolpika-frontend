"use client";

import { MediaDropzone } from "./media-dropzone-ui";
import { ProtoSelect } from "@/components/tools/proto-calculator-card";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Maximize } from "lucide-react";
import { MediaInfoPill, MediaShell, formatTime } from "./media-workspace-ui";
import { VideoStage, createSampleVideoFile, useVideoSource } from "./video-workspace-ui";

type Platform = "tiktok" | "reels" | "shorts";

const ZONES: Record<Platform, { top: string; bottom: string; side: string }> = {
  tiktok: { top: "13%", bottom: "20%", side: "8%" },
  reels: { top: "12%", bottom: "18%", side: "6%" },
  shorts: { top: "14%", bottom: "22%", side: "7%" },
};

export default function VideoSafeZoneChecker() {
  const tw = useTranslations("tools");
  const k = "video-safe-zone-checker";
  const video = useVideoSource();
  const [platform, setPlatform] = useState<Platform>("tiktok");
  const [time, setTime] = useState(0);
  const zone = ZONES[platform];

  return (
    <MediaShell
      slug={k}
      title={tw(`${k}.title`)}
      icon="Maximize"
      sampleLabel={tw(`${k}.trySample`)}
      clearLabel={tw(`${k}.clear`)}
      onSample={() => void createSampleVideoFile().then((f) => void video.load(f))}
      onReset={() => { video.clear(); setTime(0); }}
      ribbonNote={tw(`${k}.privacyRibbon`)}
      stageTitle={tw(`${k}.stageTitle`)}
      controlTitle={tw(`${k}.controlTitle`)}
      notice={video.error || undefined}
      stage={
        <>
          <MediaDropzone id="video-safe-file" kind="video" fileName={video.file?.name} onChange={(f) => void video.load(f)} />
          <VideoStage
            info={video.info}
            time={time}
            onSeek={setTime}
            overlay={
              video.info ? (
                <div className="tp-safe-overlay" style={{ top: zone.top, bottom: zone.bottom, left: zone.side, right: zone.side }}>
                  <span>{platform.toUpperCase()} SAFE AREA</span>
                </div>
              ) : null
            }
          />
          {video.info ? <MediaInfoPill parts={[`${video.info.width}x${video.info.height}`, formatTime(video.info.duration, true)]} /> : <p className="tp-tool-hint">{tw(`${k}.emptyHint`)}</p>}
        </>
      }
      controls={
        <>
          <label className="tp-tool-label" htmlFor="safe-platform">{tw(`${k}.platformLabel`)}</label>
          <ProtoSelect id="safe-platform" value={platform} options={[{ value: "tiktok", label: tw(`${k}.tiktokLabel`) }, { value: "reels", label: tw(`${k}.reelsLabel`) }, { value: "shorts", label: tw(`${k}.shortsLabel`) }]} onChange={(value) => setPlatform(value as Platform)} />
          <div className="tp-media-metric"><span>{tw(`${k}.topLabel`)}</span><strong>{zone.top}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.bottomLabel`)}</span><strong>{zone.bottom}</strong></div>
          <div className="tp-media-metric"><span>{tw(`${k}.sideLabel`)}</span><strong>{zone.side}</strong></div>
          <p className="tp-tool-hint">{tw(`${k}.hint`)}</p>
        </>
      }
    />
  );
}
