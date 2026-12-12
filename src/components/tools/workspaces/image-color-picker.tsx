"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent as ReactDragEvent, type PointerEvent as ReactPointerEvent } from "react";
import { useTranslations } from "next-intl";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CopyButton, ToolBadge, ToolPane, ToolShell, selectClassName } from "../workspace-ui";
import { ImageDrop, ImageMeta } from "../image-workspace-ui";
import ColorPicker from "./color-picker";
import {
  ACCEPTED_TYPES,
  DEFAULT_PALETTE_SIZE,
  MAX_FILE_BYTES,
  MAX_PALETTE_SIZE,
  MIN_PALETTE_SIZE,
  cssVariables,
  formatBytes,
  formatHsl,
  formatRgb,
  isAcceptedType,
  quantizePalette,
  rgbToHex,
  rgbToHsl,
  type Hsl,
  type PaletteSwatch,
  type Rgb,
} from "./image-color-picker.logic";

interface LoadedImage {
  url: string;
  name: string;
  size: number;
  width: number;
  height: number;
}

interface DecodedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  close: () => void;
}

interface PickedColor {
  hex: string;
  rgb: Rgb;
  hsl: Hsl;
}

type ColorErrorCode = "unsupported" | "tooLarge" | "decodeFailed" | "sampleFailed";

/** Turn a `#rrggbb` string into the channels the value fields show. */
function hexToRgb(hex: string): Rgb {
  const parsed = Number.parseInt(hex.replace("#", ""), 16);
  if (!Number.isFinite(parsed)) return { r: 0, g: 0, b: 0 };
  return { r: (parsed >> 16) & 255, g: (parsed >> 8) & 255, b: parsed & 255 };
}

async function decodeSource(file: File, url: string): Promise<DecodedImage> {
  if (typeof globalThis.createImageBitmap === "function") {
    try {
      const bitmap = await globalThis.createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // Fall back to an Image element.
    }
  }
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new globalThis.Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error("decode_failed"));
    element.src = url;
  });
  return { source: image, width: image.naturalWidth, height: image.naturalHeight, close: () => undefined };
}

function toOklch(rgb: Rgb): string {
  const linear = [rgb.r, rgb.g, rgb.b].map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * linear[0] + 0.5363325363 * linear[1] + 0.0514459929 * linear[2]);
  const m = Math.cbrt(0.2119034982 * linear[0] + 0.6806995451 * linear[1] + 0.1073969566 * linear[2]);
  const s = Math.cbrt(0.0883024619 * linear[0] + 0.2817188376 * linear[1] + 0.6299787005 * linear[2]);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return `${L.toFixed(2)}, ${Math.hypot(a, b).toFixed(2)}, ${Math.round((Math.atan2(b, a) * 180) / Math.PI)}`;
}

export default function ImageColorPicker() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");

  const [loaded, setLoaded] = useState<LoadedImage | null>(null);
  const [count, setCount] = useState(String(DEFAULT_PALETTE_SIZE));
  const [palette, setPalette] = useState<PaletteSwatch[]>([]);
  const [selected, setSelected] = useState<PickedColor | null>(null);
  const [loupe, setLoupe] = useState<{ x: number; y: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [errorCode, setErrorCode] = useState<ColorErrorCode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const sourceRef = useRef<DecodedImage | null>(null);
  const pixelCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const releaseSource = useCallback(() => {
    if (sourceRef.current) {
      sourceRef.current.close();
      sourceRef.current = null;
    }
  }, []);

  useEffect(() => () => releaseSource(), [releaseSource]);

  useEffect(() => {
    if (!loaded) return;
    return () => URL.revokeObjectURL(loaded.url);
  }, [loaded]);

  const buildSampleCanvas = useCallback(() => {
    const source = sourceRef.current;
    if (!source) return null;
    const canvas = document.createElement("canvas");
    const ratio = source.width / Math.max(1, source.height);
    canvas.width = Math.max(1, Math.min(512, source.width));
    canvas.height = Math.max(1, Math.round(canvas.width / ratio));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return null;
    context.drawImage(source.source, 0, 0, canvas.width, canvas.height);
    return canvas;
  }, []);

  const extract = useCallback((wanted: number) => {
    const canvas = buildSampleCanvas();
    if (!canvas) {
      setErrorCode("sampleFailed");
      return;
    }
    try {
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) {
        setErrorCode("sampleFailed");
        return;
      }
      const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const result = quantizePalette(data, wanted);
      if (result.length === 0) {
        setErrorCode("sampleFailed");
        return;
      }
      setErrorCode(null);
      setPalette(result);
    } catch {
      setErrorCode("sampleFailed");
    }
  }, [buildSampleCanvas]);

  const handleFile = useCallback(
    async (candidate: File | undefined, wanted: number) => {
      if (!candidate) return;
      if (!isAcceptedType(candidate.type)) {
        setErrorCode("unsupported");
        return;
      }
      if (candidate.size > MAX_FILE_BYTES) {
        setErrorCode("tooLarge");
        return;
      }
      setErrorCode(null);
      setBusy(true);
      const url = URL.createObjectURL(candidate);
      try {
        const decoded = await decodeSource(candidate, url);
        releaseSource();
        sourceRef.current = decoded;
        setLoaded({
          url,
          name: candidate.name,
          size: candidate.size,
          width: decoded.width,
          height: decoded.height,
        });
        pixelCanvasRef.current = buildSampleCanvas();
        setSelected(null);
        setLoupe(null);
        extract(wanted);
        setBusy(false);
      } catch {
        URL.revokeObjectURL(url);
        setErrorCode("decodeFailed");
        setBusy(false);
      }
    },
    [extract, buildSampleCanvas, releaseSource],
  );

  const pickAt = (event: ReactPointerEvent<HTMLImageElement>) => {
    const canvas = pixelCanvasRef.current;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!canvas || rect.width === 0 || rect.height === 0) return;
    const x = Math.max(0, Math.min(canvas.width - 1, Math.floor((event.nativeEvent.offsetX / rect.width) * canvas.width)));
    const y = Math.max(0, Math.min(canvas.height - 1, Math.floor((event.nativeEvent.offsetY / rect.height) * canvas.height)));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) return;
    const pixel = context.getImageData(x, y, 1, 1).data;
    if (pixel[3] < 128) return;
    const rgb: Rgb = { r: pixel[0], g: pixel[1], b: pixel[2] };
    setSelected({ hex: rgbToHex(rgb), rgb, hsl: rgbToHsl(rgb) });
    setLoupe({ x: event.nativeEvent.offsetX, y: event.nativeEvent.offsetY });
  };

  const handleSample = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 320;
    const context = canvas.getContext("2d");
    if (!context) return;
    const stops = ["#5b4bff", "#8a7cff", "#ffb27a", "#2ec4b6", "#1b1b2f"];
    stops.forEach((color, index) => {
      context.fillStyle = color;
      context.fillRect(0, (index * canvas.height) / stops.length, canvas.width, canvas.height / stops.length + 1);
    });
    canvas.toBlob((blob) => {
      if (blob) void handleFile(new File([blob], "toolpika-palette-sample.png", { type: "image/png" }), Number(count) || DEFAULT_PALETTE_SIZE);
    }, "image/png");
  };

  const handleCount = (value: string) => {
    const wanted = Math.max(MIN_PALETTE_SIZE, Math.min(MAX_PALETTE_SIZE, Number(value) || DEFAULT_PALETTE_SIZE));
    setCount(String(wanted));
    extract(wanted);
  };

  const handleReset = () => {
    releaseSource();
    pixelCanvasRef.current = null;
    setLoaded(null);
    setCount(String(DEFAULT_PALETTE_SIZE));
    setPalette([]);
    setSelected(null);
    setLoupe(null);
    setErrorCode(null);
    setDragging(false);
  };

  const errorMessage = errorCode
    ? errorCode === "unsupported"
      ? tw("image-color-picker.errorUnsupported")
      : errorCode === "tooLarge"
        ? tw("image-color-picker.errorTooLarge")
        : errorCode === "decodeFailed"
          ? tw("image-color-picker.errorDecode")
          : tw("image-color-picker.errorSample")
    : "";

  const css = useMemo(() => cssVariables(palette), [palette]);
  const activeHex = selected?.hex ?? palette[0]?.hex ?? "#5B4BFF";
  const activeRgb = selected?.rgb ?? palette[0]?.rgb ?? { r: 91, g: 75, b: 255 };
  const activeHsl = selected?.hsl ?? palette[0]?.hsl ?? rgbToHsl(activeRgb);

  const dropHandlers = {
    onDragOver: (event: ReactDragEvent<HTMLDivElement>) => { event.preventDefault(); setDragging(true); },
    onDragLeave: () => setDragging(false),
    onDrop: (event: ReactDragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragging(false);
      void handleFile(event.dataTransfer.files[0], Number(count) || DEFAULT_PALETTE_SIZE);
    },
  };

  const copyField = (id: string, label: string, value: string) => (
    <label className="flex flex-col gap-1" htmlFor={id}>
      <span className="tp-tool-label">{label}</span>
      <div className="relative">
        <input id={id} className={`${selectClassName} pr-20`} value={value} readOnly spellCheck={false} dir="ltr" />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="absolute right-1 top-1/2 -translate-y-1/2"
          onClick={() => void navigator.clipboard?.writeText(value)}
        >
          {t("copy")}
        </Button>
      </div>
    </label>
  );

  return (
    <ToolShell
      slug="image-color-picker"
      title={tw("image-color-picker.title")}
      icon="Palette"
      sampleLabel={tw("image-color-picker.trySample")}
      resetLabel={t("clear")}
      onSample={handleSample}
      onReset={handleReset}
      bodyClassName="tp-image-body--6-6"
      ribbonNote={tw("image-color-picker.privacyRibbon")}
      notice={errorMessage || undefined}
      noticeTone="danger"
      input={
        <ToolPane
          id="color-stage-title"
          title={t("preview")}
          actions={
            loaded ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => fileInputRef.current?.click()}>
                {t("replaceImage")}
              </Button>
            ) : null
          }
        >
          <input
            ref={fileInputRef}
            id="color-stage-file"
            type="file"
            accept={ACCEPTED_TYPES.join(",")}
            className="sr-only"
            onChange={(event) => void handleFile(event.target.files?.[0], Number(count) || DEFAULT_PALETTE_SIZE)}
          />
          <div className="tp-image-stage h-[380px] sm:h-[420px] w-full flex items-center justify-center overflow-hidden" data-dragging={dragging ? "true" : undefined} {...dropHandlers}>
            {!loaded ? (
              <ImageDrop
                inputRef={fileInputRef}
                title={t("dropImageHere")}
                hint="PNG, JPEG, WebP or SVG"
                onFile={(file) => void handleFile(file, Number(count) || DEFAULT_PALETTE_SIZE)}
              />
            ) : (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={loaded.url}
                  alt={tw("image-color-picker.previewAlt")}
                  className="max-w-full max-h-full object-contain cursor-crosshair"
                  onPointerMove={pickAt}
                  onPointerDown={pickAt}
                  onPointerLeave={() => setLoupe(null)}
                />
                {selected && loupe ? (
                  <span
                    aria-hidden="true"
                    className="tp-image-loupe"
                    style={{ left: loupe.x, top: loupe.y, background: selected.hex }}
                    data-hex={selected.hex}
                  />
                ) : null}
              </>
            )}
          </div>

          <ImageMeta parts={loaded ? [
            { name: loaded.name },
            formatBytes(loaded.size),
            tw("image-color-picker.pickHint"),
          ] : []} />
        </ToolPane>
      }
      result={
        <ToolPane
          id="color-palette-title"
          title={tw("image-color-picker.paletteTitle")}
          actions={
            <>
              {busy ? <ToolBadge tone="accent">{t("encoding")}</ToolBadge> : null}
              <ToolBadge tone={selected ? "accent" : "neutral"}>
                {selected ? tw("image-color-picker.selectedColor") : t("noImage")}
              </ToolBadge>
            </>
          }
        >
          <div className="tp-image-swatches" role="group" aria-label={tw("image-color-picker.paletteTitle")}>
            {palette.length > 0
              ? palette.map((swatch, index) => (
                <button
                  key={`${swatch.hex}-${index}`}
                  type="button"
                  className="tp-image-swatch"
                  style={{ background: swatch.hex }}
                  aria-label={`${swatch.hex} ${swatch.share}%`}
                  aria-pressed={(selected?.hex ?? palette[0]?.hex) === swatch.hex}
                  onClick={() => setSelected({ hex: swatch.hex, rgb: swatch.rgb, hsl: swatch.hsl })}
                />
              ))
              : Array.from({ length: 6 }, (_, index) => <span key={index} className="tp-image-swatch is-empty" aria-hidden="true" />)}
          </div>

          <div className="mt-4">
            <ColorPicker
              label="Custom color"
              value={activeHex}
              onChange={(value) => {
                const rgb = hexToRgb(value);
                setSelected({ hex: rgbToHex(rgb), rgb, hsl: rgbToHsl(rgb) });
              }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {copyField("color-hex", "HEX", activeHex.toUpperCase())}
            {copyField("color-rgb", "RGB", formatRgb(activeRgb))}
            {copyField("color-hsl", "HSL", formatHsl(activeHsl))}
            {copyField("color-oklch", "OKLCH", toOklch(activeRgb))}
          </div>

          <div className="flex items-center justify-between gap-3" style={{ marginTop: 16 }}>
            <span className="tp-tool-label">{tw("image-color-picker.cssTitle")}</span>
            <CopyButton text={css} label={tw("image-color-picker.copyCss")} copiedLabel={t("copied")} />
          </div>
          <div className="tp-output-viewer" role="region" aria-label={tw("image-color-picker.cssTitle")} aria-live="polite">
            <code dir="ltr">{css}</code>
          </div>

          <div className="flex items-center justify-between gap-3" style={{ marginTop: 16 }}>
            <label htmlFor="color-count" className="tp-tool-label">{tw("image-color-picker.colorCount")}</label>
            <input
              id="color-count"
              type="number"
              min={MIN_PALETTE_SIZE}
              max={MAX_PALETTE_SIZE}
              value={count}
              className={`${selectClassName} w-24`}
              onChange={(event) => handleCount(event.target.value)}
            />
          </div>
        </ToolPane>
      }
    />
  );
}
