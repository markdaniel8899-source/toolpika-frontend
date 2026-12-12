"use client";

import { useEffect, useId, useRef, useState } from "react";
import { clamp, hexToRgb, rgbToHex } from "./image-studio-utils";

/**
 * The shared palette offered by every colour field in the app. Keeping one
 * list means a colour picked in one tool looks the same in the next.
 */
export const COLOR_PICKER_PRESETS = [
  "#ffffff",
  "#17181c",
  "#5b4bff",
  "#0f7a5a",
  "#e5a13a",
  "#312e81",
];

/**
 * A true RGB rainbow: red, yellow, green, cyan, blue, magenta and back to
 * red. It is painted as a gradient so the hue track always reads as the
 * colour it produces.
 */
export const HUE_RAINBOW =
  "linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)";

const HEX_PATTERN = /^#?[0-9a-f]{6}$/iu;
const PANEL_WIDTH = 268;
const PANEL_HEIGHT = 330;

interface Hsv {
  h: number;
  s: number;
  v: number;
}

/** Accept `#abc123`, `abc123` and uppercase variants; fall back to black. */
export function normalizeHex(value: string): string {
  const raw = value.trim();
  if (!HEX_PATTERN.test(raw)) return "#000000";
  return `${raw.startsWith("#") ? raw : `#${raw}`}`.toLowerCase();
}

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = hexToRgb(hex).map((part) => part / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : delta / max, v: max };
}

export function hsvToHex(h: number, s: number, v: number): string {
  const chroma = v * s;
  const second = chroma * (1 - Math.abs(((h / 60) % 2) - 1));
  const match = v - chroma;
  let rgb: [number, number, number] = [0, 0, 0];
  if (h < 60) rgb = [chroma, second, 0];
  else if (h < 120) rgb = [second, chroma, 0];
  else if (h < 180) rgb = [0, chroma, second];
  else if (h < 240) rgb = [0, second, chroma];
  else if (h < 300) rgb = [second, 0, chroma];
  else rgb = [chroma, 0, second];
  return rgbToHex(
    (rgb[0] + match) * 255,
    (rgb[1] + match) * 255,
    (rgb[2] + match) * 255,
  );
}

export interface ColorPickerProps {
  /** Optional field label shown above the control row. */
  label?: string;
  /** The committed colour, written as `#rrggbb`. */
  value: string;
  onChange: (value: string) => void;
  /** Swatches shown on the control row. */
  presets?: string[];
  className?: string;
}

/**
 * The one colour control used across the app.
 *
 * The row keeps the active swatch, a compact hex badge, the preset swatches
 * and the custom-colour button on a single line. The custom panel that opens
 * from the `+` button is fully opaque so it never blends into the canvas
 * underneath it, and its hue track is a true RGB rainbow.
 */
export default function ColorPicker({
  label,
  value,
  onChange,
  presets = COLOR_PICKER_PRESETS,
  className = "",
}: ColorPickerProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const [hue, setHue] = useState(0);
  const [draft, setDraft] = useState("");
  const [synced, setSynced] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const uid = useId();

  const hex = normalizeHex(value);
  const hsv = hexToHsv(hex);

  // Keep the editable hex text in step with the committed colour without an
  // effect. The draft only follows the value when the value really changed,
  // so a half-typed hex stays on screen.
  if (value !== synced) {
    setSynced(value);
    setDraft(hex.toUpperCase());
  }

  const show = () => {
    const anchor = rootRef.current?.getBoundingClientRect();
    if (!anchor) return;
    const roomBelow = window.innerHeight - anchor.bottom;
    const top =
      roomBelow >= PANEL_HEIGHT + 16
        ? anchor.bottom + 8
        : Math.max(8, anchor.top - PANEL_HEIGHT - 8);
    setPosition({
      top,
      left: Math.max(8, Math.min(anchor.left, window.innerWidth - PANEL_WIDTH - 8)),
    });
    setHue(hexToHsv(hex).h);
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !panelRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const reposition = () => setOpen(false);
    document.addEventListener("mousedown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition, true);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition, true);
    };
  }, [open]);

  const updateSaturationValue = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const saturation = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const brightness = 1 - clamp((event.clientY - rect.top) / rect.height, 0, 1);
    onChange(hsvToHex(hue, saturation, brightness));
  };

  const updateHue = (event: React.PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const next = clamp(((event.clientX - rect.left) / rect.width) * 360, 0, 359.999);
    setHue(next);
    onChange(hsvToHex(next, hsv.s, hsv.v));
  };

  const commitDraft = (next: string) => {
    setDraft(next);
    if (HEX_PATTERN.test(next.trim())) {
      const raw = next.trim();
      onChange(raw.startsWith("#") ? raw : `#${raw}`);
    }
  };

  const pickPreset = (color: string) => {
    onChange(color);
    setDraft(color.toUpperCase());
  };

  return (
    <div className={`tp-color-picker ${className}`.trim()} ref={rootRef}>
      {label ? <span className="tp-tool-label">{label}</span> : null}

      <div className="flex w-full min-w-0 items-center justify-between gap-1.5">
        <button
          type="button"
          className="h-[26px] w-[26px] shrink-0 rounded-lg border border-slate-200 shadow-[inset_0_0_0_1px_rgba(15,23,42,0.06)] dark:border-slate-800"
          style={{ background: hex }}
          aria-label={`Open the ${label ?? "colour"} chooser`}
          aria-expanded={open}
          onClick={() => (open ? setOpen(false) : show())}
        />
        <span
          className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-tight text-slate-700 dark:bg-slate-800 dark:text-slate-200"
          title={`${label ?? "Colour"}: ${hex.toUpperCase()}`}
        >
          {hex.toUpperCase()}
        </span>

        <div className="flex min-w-0 flex-1 items-center justify-end gap-1">
          {presets.map((color) => (
            <button
              key={color}
              type="button"
              className="h-[20px] w-[20px] shrink-0 rounded-[6px] border border-slate-200 transition-transform hover:-translate-y-px dark:border-slate-800"
              style={{ background: color }}
              aria-label={`Use ${color}`}
              aria-pressed={color.toLowerCase() === hex}
              onClick={() => pickPreset(color)}
            />
          ))}
        </div>

        <button
          type="button"
          className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border border-slate-200 text-[15px] font-bold leading-none text-slate-600 transition-colors hover:border-slate-400 hover:text-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white"
          aria-label={`Open the ${label ?? "colour"} chooser`}
          aria-expanded={open}
          onClick={() => (open ? setOpen(false) : show())}
        >
          +
        </button>
      </div>

      {open ? (
        <div
          className="tp-color-picker-pop fixed z-50 border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
          ref={panelRef}
          style={{ top: position.top, left: position.left }}
          role="dialog"
          aria-label={`${label ?? "Colour"} chooser`}
        >
          <div
            className="tp-color-picker-sv"
            style={{
              background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hue} 100% 50%))`,
            }}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              updateSaturationValue(event);
            }}
            onPointerMove={(event) => {
              if (event.buttons === 1) updateSaturationValue(event);
            }}
          >
            <i style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }} />
          </div>

          <div
            className="tp-color-picker-hue"
            style={{ background: HUE_RAINBOW }}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              updateHue(event);
            }}
            onPointerMove={(event) => {
              if (event.buttons === 1) updateHue(event);
            }}
          >
            <i style={{ left: `${(hue / 360) * 100}%` }} />
          </div>

          <div className="tp-color-picker-foot">
            <label className="tp-color-picker-hex-field" htmlFor={`${uid}-hex`}>
              <span>HEX</span>
              <input
                id={`${uid}-hex`}
                value={draft}
                spellCheck={false}
                autoComplete="off"
                onChange={(event) => commitDraft(event.target.value)}
              />
            </label>
            <button
              type="button"
              className="tp-color-picker-done"
              onClick={() => setOpen(false)}
            >
              Done
            </button>
          </div>

          <div className="tp-color-picker-presets">
            {presets.map((color) => (
              <button
                key={color}
                type="button"
                style={{ background: color }}
                aria-label={`Use ${color}`}
                aria-pressed={color.toLowerCase() === hex}
                onClick={() => pickPreset(color)}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
