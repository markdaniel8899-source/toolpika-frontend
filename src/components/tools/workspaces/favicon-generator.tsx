"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ToolPane, ToolShell } from "../workspace-ui";
import { ImageMeta } from "../image-workspace-ui";
import {
  useStudioSource,
  StudioInput,
  StudioDrop,
  StudioStage,
  StudioSlider,
  StudioSegments,
  ColorPopover,
  StudioDownload,
  StudioControlRail,
} from "./image-studio-ui";
import {
  baseName,
  buildIco,
  canvasBytes,
  clamp,
  downloadBlob,
  formatBytes,
  makeZip,
  newCanvas,
  roundRectPath,
  type ZipEntry,
} from "./image-studio-utils";

const SIZES = [16, 32, 180, 192, 512] as const;
const ICO_SIZES = [16, 32, 48] as const;
type Shape = "square" | "rounded" | "circle";

/** File name used in the ZIP for each exported PNG size. */
const PNG_NAMES: Record<number, string> = {
  16: "favicon-16.png",
  32: "favicon-32.png",
  180: "apple-touch-icon.png",
  192: "favicon-192.png",
  512: "favicon-512.png",
};

function drawFavicon(
  ctx: CanvasRenderingContext2D,
  size: number,
  image: HTMLImageElement,
  padding: number,
  shape: Shape,
  radius: number,
  background: string,
) {
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  if (shape === "circle") {
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();
  } else if (shape === "rounded") {
    roundRectPath(ctx, 0, 0, size, size, (radius / 100) * (size / 2));
    ctx.clip();
  }
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, size, size);

  const inset = (clamp(padding, 0, 40) / 100) * size;
  const available = Math.max(1, size - 2 * inset);
  const scale = Math.min(
    available / Math.max(1, image.naturalWidth),
    available / Math.max(1, image.naturalHeight),
  );
  const drawWidth = Math.max(1, image.naturalWidth * scale);
  const drawHeight = Math.max(1, image.naturalHeight * scale);
  ctx.drawImage(image, (size - drawWidth) / 2, (size - drawHeight) / 2, drawWidth, drawHeight);
  ctx.restore();
}

function FaviconTile({
  size,
  image,
  padding,
  shape,
  radius,
  background,
}: {
  size: number;
  image: HTMLImageElement;
  padding: number;
  shape: Shape;
  radius: number;
  background: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawFavicon(ctx, size, image, padding, shape, radius, background);
  }, [size, image, padding, shape, radius, background]);

  return (
    <div className="tp-favicon-tile">
      <div className="tp-favicon-canvas">
        <canvas ref={canvasRef} width={size} height={size} />
      </div>
      <span className="tp-favicon-label">{size} × {size}</span>
    </div>
  );
}

export default function FaviconGenerator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const studio = useStudioSource({ id: "favicon-generator-file", sample: "icon" });
  const source = studio.source;

  const [padding, setPadding] = useState(8);
  const [shape, setShape] = useState<Shape>("rounded");
  const [radius, setRadius] = useState(22);
  const [background, setBackground] = useState("#5b4bff");

  const reset = () => {
    studio.clear();
    setPadding(8);
    setShape("rounded");
    setRadius(22);
    setBackground("#5b4bff");
  };

  const handleDownload = async () => {
    const source = studio.source;
    if (!source) return;
    const name = baseName(source.file.name);
    const entries: ZipEntry[] = [];

    const render = (size: number) => {
      const canvas = newCanvas(size, size);
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      drawFavicon(ctx, size, source.image, padding, shape, radius, background);
      return canvas;
    };

    for (const size of SIZES) {
      const canvas = render(size);
      if (!canvas) return;
      entries.push({
        name: PNG_NAMES[size] ?? `favicon-${size}.png`,
        data: await canvasBytes(canvas, "image/png"),
      });
    }

    // One .ico file that bundles the small sizes for legacy favicon requests.
    const icoImages: { size: number; bytes: Uint8Array }[] = [];
    for (const size of ICO_SIZES) {
      const canvas = render(size);
      if (!canvas) return;
      icoImages.push({ size, bytes: await canvasBytes(canvas, "image/png") });
    }
    entries.push({ name: "favicon.ico", data: buildIco(icoImages) });

    const manifest = {
      name,
      short_name: name.slice(0, 12),
      icons: [192, 512].map((size) => ({
        src: PNG_NAMES[size],
        sizes: `${size}x${size}`,
        type: "image/png",
      })),
    };
    entries.push({ name: "manifest.json", data: JSON.stringify(manifest, null, 2) });

    const head = [
      "<!-- Copy these tags into the <head> of your page and ship the PNG files in the site root. -->",
      '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16.png" />',
      '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png" />',
      '<link rel="icon" href="/favicon.ico" sizes="any" />',
      '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />',
      '<link rel="manifest" href="/manifest.json" />',
    ].join("\n");
    entries.push({ name: "head.html", data: head });

    downloadBlob(makeZip(entries), `${name}-favicon.zip`);
  };

  return (
    <ToolShell
      slug="favicon-generator"
      title={tw("favicon-generator.title")}
      icon="AppWindow"
      sampleLabel={tw("favicon-generator.trySample")}
      resetLabel={t("clear")}
      onSample={() => void studio.loadSample()}
      onReset={reset}
      bodyClassName="tp-image-body--7-5"
      ribbonNote={tw("favicon-generator.privacyRibbon")}
      input={
        <ToolPane id="favicon-generator-stage-title" title={t("preview")}>
          <StudioInput controller={studio} />
          <StudioStage>
            {!source ? (
              <StudioDrop
                controller={studio}
                title={t("dropImageHere")}
                hint="Drop, browse or press Ctrl+V to paste"
              />
            ) : (
              <div className="tp-favicon-preview">
                {SIZES.map((size) => (
                  <FaviconTile
                    key={size}
                    size={size}
                    image={source.image}
                    padding={padding}
                    shape={shape}
                    radius={radius}
                    background={background}
                  />
                ))}
              </div>
            )}
          </StudioStage>
          <ImageMeta
            parts={source
              ? [
                  { name: source.file.name },
                  `${source.image.naturalWidth} × ${source.image.naturalHeight}`,
                  formatBytes(source.file.size),
                ]
              : []}
          />
          {studio.error ? <p className="tp-tool-error" role="alert">{studio.error}</p> : null}
        </ToolPane>
      }
      result={
        <ToolPane id="favicon-generator-controls-title" title="">
          <StudioControlRail
            footer={
              <StudioDownload
                label={t("download")}
                disabled={!studio.source}
                onClick={() => void handleDownload()}
              />
            }
          >
            <StudioSegments
              label="Shape"
              value={shape}
              options={[
                { value: "square", label: "Square" },
                { value: "rounded", label: "Rounded" },
                { value: "circle", label: "Circle" },
              ]}
              onChange={setShape}
            />
            <StudioSlider label="Padding" value={padding} min={0} max={30} unit="%" onChange={setPadding} disabled={shape === "circle"} />
            <StudioSlider label="Corner radius" value={radius} min={0} max={50} unit="%" onChange={setRadius} disabled={shape !== "rounded"} />
            <ColorPopover label="Background" value={background} onChange={setBackground} />
            <p className="tp-tool-hint">
              The ZIP contains favicon-16.png, favicon-32.png, apple-touch-icon.png (180 × 180),
              favicon-192.png, favicon-512.png, a multi-size favicon.ico, a manifest.json and a
              head.html snippet with the matching link tags.
            </p>
          </StudioControlRail>
        </ToolPane>
      }
    />
  );
}
