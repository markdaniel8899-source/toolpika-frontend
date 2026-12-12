"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolPane, ToolShell, selectClassName } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  useStudioSource,
  StudioInput,
  StudioDrop,
  StudioStage,
  StudioSlider,
  StudioSegments,
  StudioSwitch,
  StudioFontMenu,
  ColorPopover,
  AnchorGrid,
  StudioDownload,
  StudioControlRail,
  StudioFormatToggle,
  useFittedCanvas,
} from "./image-studio-ui";
import {
  ensureFontsLoaded,
  findStudioFont,
  studioFontCanvas,
} from "./image-studio-fonts";
import {
  clamp,
  formatBytes,
  baseName,
  loadImage,
  saveStudioCanvas,
  type StudioOutputFormat,
} from "./image-studio-utils";

type WatermarkMode = "text" | "logo";

const MODE_OPTIONS: { value: WatermarkMode; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "logo", label: "Logo" },
];

function anchorPoint(anchor: string, width: number, height: number, margin: number) {
  const column = anchor[1] === "l" ? 0 : anchor[1] === "r" ? 1 : 0.5;
  const row = anchor[0] === "t" ? 0 : anchor[0] === "b" ? 1 : 0.5;
  return {
    x: margin + column * (width - 2 * margin),
    y: margin + row * (height - 2 * margin),
  };
}

export default function ImageWatermark() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({ id: "image-watermark-file", sample: "photo" });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const logoUrlRef = useRef<string | null>(null);

  const [mode, setMode] = useState<WatermarkMode>("text");
  const [text, setText] = useState("© Your Brand");
  const [font, setFont] = useState("inter");
  const [color, setColor] = useState("#ffffff");
  const [opacity, setOpacity] = useState(70);
  const [size, setSize] = useState(10);
  const [anchor, setAnchor] = useState("br");
  const [tiled, setTiled] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [format, setFormat] = useState<StudioOutputFormat>("png");
  const [logo, setLogo] = useState<{ url: string; image: HTMLImageElement } | null>(null);

  useEffect(() => () => {
    if (logoUrlRef.current) URL.revokeObjectURL(logoUrlRef.current);
  }, []);

  const source = studio.source;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    const width = source.image.naturalWidth;
    const height = source.image.naturalHeight;
    if (!width || !height) return;

    // The backing store is locked to the source pixels so the export always
    // matches the preview, no matter how the canvas is scaled on screen.
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const option = findStudioFont(font);
    const stack = studioFontCanvas(option);
    let cancelled = false;

    const paint = async () => {
      await ensureFontsLoaded(stack, option.weight);
      if (cancelled) return;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(source.image, 0, 0, width, height);

      const fontSize = clamp((width * size) / 100, 8, width);
      let markWidth = fontSize * Math.max(1, text.length) * 0.6;
      let markHeight = fontSize * 1.2;
      if (mode === "logo") {
        if (!logo) return;
        markWidth = clamp((width * size) / 100, 4, width * 0.8);
        markHeight = clamp(markWidth * (logo.image.naturalHeight / Math.max(1, logo.image.naturalWidth)), 4, height * 0.8);
      } else {
        ctx.font = `700 ${fontSize}px ${stack}`;
        markWidth = Math.max(fontSize, ctx.measureText(text).width);
      }

      const drawMark = (x: number, y: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.globalAlpha = clamp(opacity, 0, 100) / 100;
        if (mode === "logo" && logo) {
          ctx.drawImage(logo.image, -markWidth / 2, -markHeight / 2, markWidth, markHeight);
        } else {
          ctx.font = `700 ${fontSize}px ${stack}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillStyle = color;
          ctx.fillText(text || " ", 0, 0, width * 0.9);
        }
        ctx.restore();
      };

      const margin = Math.max(width, height) * 0.04;
      if (tiled) {
        const stepX = Math.max(markWidth * 1.7, width * 0.14);
        const stepY = Math.max(markHeight * 2.4, height * 0.16);
        for (let y = margin; y <= height - margin / 2; y += stepY) {
          for (let x = margin; x <= width - margin / 2; x += stepX) {
            drawMark(x, y);
          }
        }
      } else {
        const point = anchorPoint(anchor, width, height, margin);
        drawMark(point.x, point.y);
      }
    };

    void paint();
    return () => {
      cancelled = true;
    };
  }, [source, mode, text, font, color, opacity, size, anchor, tiled, rotation, logo]);

  const signature = source
    ? `${source.url}:${source.image.naturalWidth}x${source.image.naturalHeight}:${font}`
    : "empty";
  useFittedCanvas(canvasRef, signature);

  const loadLogo = async (file?: File) => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    try {
      const image = await loadImage(url);
      if (logoUrlRef.current) URL.revokeObjectURL(logoUrlRef.current);
      logoUrlRef.current = url;
      setLogo({ url, image });
      setMode("logo");
    } catch {
      URL.revokeObjectURL(url);
    }
  };

  const clearLogo = () => {
    if (logoUrlRef.current) URL.revokeObjectURL(logoUrlRef.current);
    logoUrlRef.current = null;
    setLogo(null);
    if (logoInputRef.current) logoInputRef.current.value = "";
  };

  const reset = () => {
    studio.clear();
    clearLogo();
    setMode("text");
    setText("© Your Brand");
    setFont("inter");
    setColor("#ffffff");
    setOpacity(70);
    setSize(10);
    setAnchor("br");
    setTiled(false);
    setRotation(0);
    setFormat("png");
  };

  const handleDownload = () => {
    if (!studio.source || !canvasRef.current) return;
    void saveStudioCanvas(
      canvasRef.current,
      `${baseName(studio.source.file.name)}-watermarked`,
      format,
    );
  };

  return (
    <ToolShell
      slug="image-watermark"
      title={tw("image-watermark.title")}
      icon="Droplet"
      sampleLabel={tw("image-watermark.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("image-watermark.privacyRibbon")}
      input={
        <ToolPane id="watermark-stage-title" title="Preview">
          <StudioInput controller={studio} />
          <StudioStage>
            {!studio.source ? (
              <StudioDrop controller={studio} title={t("dropImageHere")} hint="Drop, browse or press Ctrl+V to paste" />
            ) : (
              <canvas ref={canvasRef} className="max-w-full max-h-full object-contain" aria-label="Watermarked image preview" />
            )}
          </StudioStage>
          <ImageMeta parts={studio.source ? [
            { name: studio.source.file.name },
            `${studio.source.image.naturalWidth} × ${studio.source.image.naturalHeight}`,
            formatBytes(studio.source.file.size),
            mode === "logo" ? `Logo: ${logo ? "loaded" : "none"}` : `Text: ${text || "—"}`,
          ] : []} />
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane id="watermark-controls-title" title="">
          <StudioControlRail
            footer={
              <StudioDownload
                label={t("download")}
                disabled={!studio.source}
                onClick={handleDownload}
              />
            }
          >
            <StudioSegments label="Mode" value={mode} options={MODE_OPTIONS} onChange={setMode} />

            {mode === "text" ? (
              <>
                <div className="tp-studio-field">
                  <span className="tp-tool-label">Watermark text</span>
                  <input
                    className={selectClassName}
                    type="text"
                    value={text}
                    maxLength={80}
                    onChange={(event) => setText(event.target.value)}
                  />
                </div>
                <StudioFontMenu label="Font" value={font} onChange={setFont} />
                <ColorPopover label="Text colour" value={color} onChange={setColor} />
              </>
            ) : (
              <div className="tp-studio-field">
                <span className="tp-tool-label">Logo image</span>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(event) => void loadLogo(event.target.files?.[0])}
                />
                <div className="tp-image-pills">
                  <button type="button" className="tp-image-pill" onClick={() => logoInputRef.current?.click()}>
                    {logo ? "Replace logo" : "Upload logo"}
                  </button>
                  {logo ? (
                    <button type="button" className="tp-image-pill" onClick={clearLogo}>Remove logo</button>
                  ) : null}
                </div>
                <p className="tp-tool-hint">PNG or SVG logos work best. The upload stays on this device.</p>
              </div>
            )}

            <StudioSlider
              label={mode === "logo" ? "Logo size" : "Text size"}
              value={size}
              min={2}
              max={40}
              unit="%"
              onChange={setSize}
            />
            <StudioSlider label="Opacity" value={opacity} min={5} max={100} unit="%" onChange={setOpacity} />
            <StudioSlider label="Rotation" value={rotation} min={-45} max={45} unit="°" onChange={setRotation} />
            <StudioSwitch label="Tile across image" checked={tiled} onChange={setTiled} />
            <StudioFormatToggle value={format} onChange={setFormat} />
            <div className="tp-studio-field">
              <span className="tp-tool-label">Anchor point</span>
              <AnchorGrid value={anchor} onChange={setAnchor} />
            </div>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
