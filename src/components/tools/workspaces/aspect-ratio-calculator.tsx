"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useCallback, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ClipboardPaste, Ruler } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemedSelect } from "@/components/ui/themed-select";
import {
  CopyButton,
  DownloadButton,
  NumberStepper,
  SegmentedControl,
  Stat,
  ToolEmpty,
  ToolField,
  ToolPane,
  ToolShell,
  useCopyShortcut,
  useDebounced,
  useToolNotice,
} from "@/components/tools/workspace-ui";
import {
  commonRatios,
  parseRatio,
  RatioError,
  reduceRatio,
  scaleDimensions,
  type Dimensions,
  type Ratio,
} from "./aspect-ratio-calculator.logic";

type LockMode = "width" | "height";

type Calculation =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "ready"; dimensions: Dimensions; ratio: Ratio };

const ERROR_ID = "tp-arc-error";

export default function AspectRatioCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [target, setTarget] = useState("");
  const [preset, setPreset] = useState("");
  const [lock, setLock] = useState<LockMode>("width");
  const { notice, showNotice } = useToolNotice();
  const widthRef = useRef<HTMLInputElement | null>(null);

  const delayedWidth = useDebounced(width);
  const delayedHeight = useDebounced(height);
  const delayedTarget = useDebounced(target);

  const calculation = useMemo<Calculation>(() => {
    if (!delayedWidth.trim() || !delayedHeight.trim() || !delayedTarget.trim()) {
      return { status: "idle" };
    }

    const sourceWidth = Number(delayedWidth);
    const sourceHeight = Number(delayedHeight);
    const goal = Number(delayedTarget);
    if (
      !Number.isFinite(sourceWidth) ||
      !Number.isFinite(sourceHeight) ||
      !Number.isFinite(goal)
    ) {
      return { status: "error", message: tw("aspect-ratio-calculator.errorNumber") };
    }
    if (sourceWidth <= 0 || sourceHeight <= 0 || goal <= 0) {
      return { status: "error", message: tw("aspect-ratio-calculator.errorPositive") };
    }

    try {
      return {
        status: "ready",
        dimensions: scaleDimensions(
          sourceWidth,
          sourceHeight,
          lock === "width" ? { width: goal } : { height: goal },
          "nearest",
        ),
        ratio: reduceRatio(sourceWidth, sourceHeight),
      };
    } catch (error) {
      const message =
        error instanceof RatioError && error.code === "MISSING_TARGET"
          ? tw("aspect-ratio-calculator.errorTarget")
          : tw("aspect-ratio-calculator.errorPositive");
      return { status: "error", message };
    }
  }, [delayedWidth, delayedHeight, delayedTarget, lock, tw]);

  const resultText = useMemo(() => {
    if (calculation.status !== "ready") return "";
    return tw("aspect-ratio-calculator.copyText", {
      ratio: `${calculation.ratio.w}:${calculation.ratio.h}`,
      width: calculation.dimensions.width,
      height: calculation.dimensions.height,
      w: calculation.ratio.w,
      h: calculation.ratio.h,
    });
  }, [calculation, tw]);

  const handleCopy = useCallback(() => {
    if (!resultText) return;
    void (async () => {
      try {
        await navigator.clipboard.writeText(resultText);
      } catch {
        showNotice(tw("aspect-ratio-calculator.clipboardUnavailable"));
      }
    })();
  }, [resultText, showNotice, tw]);

  useCopyShortcut(handleCopy);

  const handleSample = useCallback(() => {
    setWidth("1920");
    setHeight("1080");
    setPreset("16:9");
    setTarget(lock === "width" ? "1280" : "720");
  }, [lock]);

  const handleReset = useCallback(() => {
    setWidth("");
    setHeight("");
    setTarget("");
    setPreset("");
    setLock("width");
    widthRef.current?.focus();
  }, []);

  const handlePaste = useCallback(async () => {
    try {
      const clip = await navigator.clipboard.readText();
      const parsed = parseRatio(clip);
      if (!parsed) {
        showNotice(tw("aspect-ratio-calculator.pasteInvalid"));
      } else {
        setWidth(String(parsed.w));
        setHeight(String(parsed.h));
        setPreset("");
      }
    } catch {
      showNotice(tw("aspect-ratio-calculator.clipboardUnavailable"));
    }
    widthRef.current?.focus();
  }, [showNotice, tw]);

  const handlePreset = (value: string) => {
    setPreset(value);
    if (!value) return;
    const matched = parseRatio(value);
    if (!matched) return;
    setWidth(String(matched.w));
    setHeight(String(matched.h));
  };

  const describedBy = calculation.status === "error" ? ERROR_ID : undefined;

  // Fit the ratio into the result pane while keeping the exact proportions.
  const previewSize = useMemo(() => {
    if (calculation.status !== "ready") return null;
    const scale = Math.min(480 / calculation.ratio.w, 240 / calculation.ratio.h);
    return {
      width: Math.max(1, Math.round(calculation.ratio.w * scale)),
      height: Math.max(1, Math.round(calculation.ratio.h * scale)),
    };
  }, [calculation]);
  return (
    <ProtoCalculatorCard
      slug="aspect-ratio-calculator"
      title={tw("aspect-ratio-calculator.title")}
      icon="Ruler"
      sampleLabel={tw("aspect-ratio-calculator.trySample")}
      resetLabel={tw("aspect-ratio-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      tabs={[
        { value: "width", label: tw("aspect-ratio-calculator.byWidth") },
        { value: "height", label: tw("aspect-ratio-calculator.byHeight") },
      ]}
      tabValue={lock}
      onTabChange={(next) => { setLock(next as LockMode); setPreset(""); }}
      fields={[
        { id: "tp-ar-width", label: tw("aspect-ratio-calculator.widthLabel"), value: width, onChange: setWidth, suffix: "px" },
        { id: "tp-ar-height", label: tw("aspect-ratio-calculator.heightLabel"), value: height, onChange: setHeight, suffix: "px" },
        { id: "tp-ar-target", label: lock === "width" ? tw("aspect-ratio-calculator.targetWidthLabel") : tw("aspect-ratio-calculator.targetHeightLabel"), value: target, onChange: setTarget, suffix: "px" },
        {
          id: "tp-ar-preset",
          label: tw("aspect-ratio-calculator.presetLabel"),
          value: preset,
          onChange: handlePreset,
          options: [
            { value: "", label: tw("aspect-ratio-calculator.presetCustom") },
            ...commonRatios.map((ratio) => ({
              value: `${ratio.w}:${ratio.h}`,
              label: `${ratio.w}:${ratio.h}`,
            })),
          ],
          inputMode: "text",
        },
      ]}
      resultEyebrow={tw("aspect-ratio-calculator.resultTitle")}
      resultPill={tw("aspect-ratio-calculator.paste")}
      hero={calculation.status === "ready" ? `${calculation.ratio.w}:${calculation.ratio.h}` : ""}
      stats={[
        { label: tw("aspect-ratio-calculator.reducedLabel"), value: calculation.status === "ready" ? `${calculation.ratio.w}:${calculation.ratio.h}` : "" },
        { label: tw("aspect-ratio-calculator.previewSize"), value: calculation.status === "ready" ? `${calculation.dimensions.width} x ${calculation.dimensions.height}` : "" },
        { label: tw("aspect-ratio-calculator.cssLabel"), value: calculation.status === "ready" ? `aspect-ratio: ${calculation.ratio.w}/${calculation.ratio.h}` : "" },
      ]}
      formula={calculation.status === "ready" ? `${width} / ${height} = ${calculation.ratio.w} / ${calculation.ratio.h}` : tw("aspect-ratio-calculator.paste")}
      note={notice || undefined}
      error={calculation.status === "error" ? calculation.message : undefined}
    />
  );
}
