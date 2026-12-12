"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolBadge, ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  useStudioSource, StudioInput, StudioDrop, StudioStage, StudioSegments,
  StudioNumber, StudioSlider, StudioDownload, StudioImage,
StudioControlRail,
} from "./image-studio-ui";
import {
  baseName, canvasBytes, downloadBlob, downloadCanvas, extensionFor,
  formatBytes, makeZip, type ZipEntry,
} from "./image-studio-utils";
import {
  decodeAnimatedImage, frameCanvas, frameDataUrl, type DecodedFrame,
} from "./image-studio-gif";

type OutputFormat = "png" | "jpg";
type Sampling = "all" | "nth";

const OUTPUTS: { value: OutputFormat; label: string }[] = [
  { value: "png", label: "PNG" },
  { value: "jpg", label: "JPG" },
];

const SAMPLING: { value: Sampling; label: string }[] = [
  { value: "all", label: "All frames" },
  { value: "nth", label: "Every Nth frame" },
];

function frameName(index: number, format: OutputFormat) {
  return `frame-${String(index + 1).padStart(3, "0")}.${extensionFor(format === "png" ? "image/png" : "image/jpeg")}`;
}

export default function GifFrameExtractor() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({
    id: "gif-extractor-file",
    accept: "image/gif,image/webp",
    sample: "raster",
  });
  const [frames, setFrames] = useState<DecodedFrame[]>([]);
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [selected, setSelected] = useState(0);
  const [output, setOutput] = useState<OutputFormat>("png");
  const [sampling, setSampling] = useState<Sampling>("all");
  const [interval, setInterval] = useState(5);
  const [quality, setQuality] = useState(92);
  const [decodedKey, setDecodedKey] = useState("");
  const [error, setError] = useState("");
  const [sourceKey, setSourceKey] = useState("");

  useEffect(() => {
    if (!studio.source) return;
    const current = studio.source;
    let cancelled = false;
    void decodeAnimatedImage(current.file)
      .then((decoded) => {
        if (cancelled) return;
        setFrames(decoded);
        setThumbs(decoded.map((frame) => frameDataUrl(frame, 96)));
        setSelected(0);
        setDecodedKey(current.url);
        if (decoded.length === 0) setError("No frames could be decoded from this file.");
      })
      .catch(() => {
        if (cancelled) return;
        setFrames([]);
        setThumbs([]);
        setDecodedKey(current.url);
        setError("That animation could not be decoded in this browser.");
      });
    return () => { cancelled = true; };
  }, [studio.source]);

  // A new file invalidates every frame that was decoded for the previous one.
  const nextSourceKey = studio.source?.url ?? "";
  if (nextSourceKey !== sourceKey) {
    setSourceKey(nextSourceKey);
    setFrames([]);
    setThumbs([]);
    setSelected(0);
    setDecodedKey("");
    setError("");
  }

  const busy = Boolean(studio.source) && decodedKey !== studio.source?.url;

  const chosen = useMemo(
    () => sampling === "all" ? frames : frames.filter((frame) => frame.index % interval === 0),
    [frames, sampling, interval],
  );

  const hasWebCodecs = "ImageDecoder" in globalThis;
  const isWebp = Boolean(studio.source && (
    studio.source.file.type === "image/webp" || /\.webp$/iu.test(studio.source.file.name)
  ));
  const showCodecWarning = Boolean(studio.source) && ((isWebp && !hasWebCodecs) || (!busy && !error && frames.length === 0));
  const activeFrame = frames[Math.min(selected, Math.max(0, frames.length - 1))];
  const mime = output === "png" ? "image/png" : "image/jpeg";

  const downloadFrame = async (frame: DecodedFrame) => {
    await downloadCanvas(frameCanvas(frame), frameName(frame.index, output), mime, quality);
  };

  const handleBulk = async () => {
    if (!studio.source || chosen.length === 0) return;
    const entries: ZipEntry[] = [];
    for (const frame of chosen) {
      entries.push({
        name: frameName(frame.index, output),
        data: await canvasBytes(frameCanvas(frame), mime, quality),
      });
    }
    downloadBlob(makeZip(entries), `${baseName(studio.source.file.name)}-frames.zip`);
  };

  const handleReset = () => {
    studio.clear();
    setFrames([]);
    setThumbs([]);
    setSelected(0);
    setDecodedKey("");
    setError("");
  };

  return (
    <ToolShell
      slug="gif-frame-extractor"
      title={tw("gif-frame-extractor.title")}
      icon="Film"
      sampleLabel={tw("gif-frame-extractor.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={handleReset}
      bodyClassName="tp-image-body--6-6"
      ribbonNote={tw("gif-frame-extractor.privacyRibbon")}
      input={
        <ToolPane id="gif-stage-title" title="Preview">
          <StudioInput controller={studio} />
          <StudioStage>
            {!studio.source ? (
              <StudioDrop
                controller={studio}
                title={t("dropImageHere")}
                hint="GIF or animated WebP · drop, browse or press Ctrl+V"
                badge="GIF · WebP"
              />
            ) : thumbs.length > 0 && thumbs[selected] ? (
              <StudioImage src={thumbs[selected] ?? ""} alt={`Frame ${selected + 1}`} />
            ) : (
              <StudioImage src={studio.source.url} alt="Animation preview" />
            )}
            {activeFrame ? (
              <span className="tp-image-stage-tag tp-image-stage-tag--left">
                #{activeFrame.index + 1} · {activeFrame.delayMs} ms
              </span>
            ) : null}
          </StudioStage>
          <ImageMeta parts={studio.source ? [
            { name: studio.source.file.name },
            `${frames.length} frame${frames.length === 1 ? "" : "s"}`,
            formatBytes(studio.source.file.size),
          ] : []} />
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
          {error ? <p className="tp-tool-error" role="alert">{error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane
          id="gif-options-title"
          title=""
          actions={
            <ToolBadge tone={frames.length ? "accent" : "neutral"}>
              {!studio.source ? t("noImage") : busy ? "Decoding" : `${chosen.length} of ${frames.length} frames`}
            </ToolBadge>
          }
        >
          <StudioControlRail
            footer={
              <StudioDownload label="Download frames as ZIP" disabled={chosen.length === 0} onClick={() => void handleBulk()} />
            }
          >
            {showCodecWarning ? (
              <ToolBadge tone="warning">
                Animated WebP frames need WebCodecs ImageDecoder, which this browser does not expose. GIF files still decode locally with the built-in reader.
              </ToolBadge>
            ) : null}

            {thumbs.length > 0 ? (
              <>
                <span className="tp-tool-label">Frame strip · click a frame to download it</span>
                <div className="tp-studio-strip" role="group" aria-label="Decoded frames">
                  {frames.map((frame, index) => (
                    <button
                      key={frame.index}
                      type="button"
                      aria-pressed={selected === index}
                      aria-label={`Select and download frame ${index + 1}`}
                      onClick={() => {
                        setSelected(index);
                        void downloadFrame(frame);
                      }}
                    >
                      <StudioImage src={thumbs[index] ?? ""} alt="" />
                      <span className="tp-studio-strip-meta">#{index + 1} · {frame.delayMs}ms</span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p className="tp-field-hint">Load a GIF or animated WebP to see its frames here.</p>
            )}

            <StudioSegments label={t("format")} value={output} options={OUTPUTS} onChange={setOutput} />
            <StudioSegments label="Sampling" value={sampling} options={SAMPLING} onChange={setSampling} />
            {sampling === "nth" ? (
              <StudioNumber label="Every Nth frame" value={interval} onChange={setInterval} min={1} max={60} suffix="" />
            ) : null}
            {output === "jpg" ? (
              <StudioSlider label={t("quality")} value={quality} min={40} max={100} unit="%" onChange={setQuality} />
            ) : null}

            <p className="tp-field-hint">PNG keeps flat colours crisp; JPG is smaller for photographic frames.</p>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
