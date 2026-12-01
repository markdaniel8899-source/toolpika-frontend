"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { ToolTrustBadges } from "@/components/tools/tool-trust-badges";
import { WishlistButton } from "@/components/tools/wishlist-button";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolIcon } from "@/components/tools/tool-icon";
import {
  CopyButton,
  DownloadButton,
  FieldHint,
  HeroValue,
  NumberStepper,
  ToolEmpty,
  ToolFormulaNote,
} from "../workspace-ui";
import {
  PPI_DEFAULTS,
  calculatePpi,
  previewSize,
  type PpiErrorCode,
} from "./ppi-calculator.logic";

const ERROR_ID = "tp-ppi-error";

const PRESETS = [
  { key: "preset1080p", width: 1920, height: 1080, diagonal: 24 },
  { key: "preset1440p", width: 2560, height: 1440, diagonal: 27 },
  { key: "preset4k", width: 3840, height: 2160, diagonal: 27 },
  { key: "presetMacbook", width: 3024, height: 1964, diagonal: 14 },
] as const;

export default function PpiCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [diagonal, setDiagonal] = useState("");

  const calculation = useMemo(() => {
    if (!width.trim() || !height.trim() || !diagonal.trim()) return null;
    return calculatePpi({
      width: Number(width),
      height: Number(height),
      diagonalInches: Number(diagonal),
    });
  }, [width, height, diagonal]);

  const ready = calculation?.ok ? calculation : null;
  const code: PpiErrorCode | null = calculation && !calculation.ok ? calculation.code : null;
  const errorText = code
    ? `${code === "nonPositive"
      ? tw("ppi-calculator.errorPositive")
      : tw("ppi-calculator.errorNumber")} ${code === "nonPositive"
      ? tw("ppi-calculator.fixPositive")
      : tw("ppi-calculator.fixNumber")}`
    : "";

  const preview = useMemo(() => {
    if (!ready) return null;
    return previewSize(Number(width), Number(height), 360, 140);
  }, [ready, width, height]);

  const summary = useMemo(() => {
    if (!ready) return "";
    return tw("ppi-calculator.copyText", {
      ppi: ready.ppi.toFixed(1),
      width: Number(width),
      height: Number(height),
      inches: Number(diagonal),
      ratio: `${ready.ratio.w}:${ready.ratio.h}`,
    });
  }, [ready, width, height, diagonal, tw]);

  const applyPreset = (widthValue: number, heightValue: number, diagonalValue: number) => {
    setWidth(String(widthValue));
    setHeight(String(heightValue));
    setDiagonal(String(diagonalValue));
  };

  const handleSample = () => {
    applyPreset(
      PPI_DEFAULTS.width,
      PPI_DEFAULTS.height,
      PPI_DEFAULTS.diagonalInches,
    );
  };

  const clearAll = () => {
    setWidth("");
    setHeight("");
    setDiagonal("");
  };
  return (
    <ProtoCalculatorCard
      slug="ppi-calculator"
      title={tw("ppi-calculator.title")}
      icon="Ruler"
      sampleLabel={tw("ppi-calculator.trySample")}
      resetLabel={tw("ppi-calculator.reset")}
      onSample={handleSample}
      onReset={clearAll}
      tabs={[
        { value: "1080p", label: tw("ppi-calculator.preset1080p") },
        { value: "1440p", label: tw("ppi-calculator.preset1440p") },
        { value: "4k", label: tw("ppi-calculator.preset4k") },
        { value: "macbook", label: tw("ppi-calculator.presetMacbook") },
      ]}
      tabValue=""
      onTabChange={(next) => {
        if (next === "1080p") applyPreset(1920, 1080, 24);
        if (next === "1440p") applyPreset(2560, 1440, 27);
        if (next === "4k") applyPreset(3840, 2160, 27);
        if (next === "macbook") applyPreset(3024, 1964, 14);
      }}
      fields={[
        { id: "tp-ppi-width", label: tw("ppi-calculator.widthLabel"), value: width, onChange: setWidth, suffix: "px" },
        { id: "tp-ppi-height", label: tw("ppi-calculator.heightLabel"), value: height, onChange: setHeight, suffix: "px" },
        { id: "tp-ppi-diagonal", label: tw("ppi-calculator.diagonalLabel"), value: diagonal, onChange: setDiagonal, suffix: "in" },
      ]}
      resultEyebrow={tw("ppi-calculator.heroLabel")}
      resultPill={ready ? `${ready.ratio.w}:${ready.ratio.h}` : ""}
      hero={ready ? ready.ppi.toFixed(1) : ""}
      heroUnit="PPI"
      stats={[
        { label: tw("ppi-calculator.statMegapixels"), value: ready ? ready.megapixels.toFixed(1) : "" },
        { label: tw("ppi-calculator.statAspect"), value: ready ? `${ready.ratio.w}:${ready.ratio.h}` : "" },
        { label: tw("ppi-calculator.badgeDotPitch"), value: ready ? `${(25.4 / ready.ppi).toFixed(3)} mm` : "" },
      ]}
      formula={ready ? `sqrt(${width}^2 + ${height}^2) / ${diagonal} = ${ready.ppi.toFixed(1)}` : tw("ppi-calculator.heroNote")}
      note={tw("ppi-calculator.heroNote")}
      error={errorText}
    />
  );
}
