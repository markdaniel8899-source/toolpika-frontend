"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Gauge, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CopyButton,
  DownloadButton,
  NumberStepper,
  SegmentedControl,
  Stat,
  ToolBadge,
  ToolEmpty,
  ToolField,
  ToolPane,
  ToolShell,
  useCopyShortcut,
  usePersistedOptions,
} from "@/components/tools/workspace-ui";
import {
  calculateBmi,
  DEFAULTS,
  formatBmiReport,
  type BmiCategory,
  type BmiErrorCode,
  type UnitSystem,
} from "./bmi-calculator.logic";

const ERROR_ID = "tp-bmi-error";

const BADGE_TONE: Record<BmiCategory, "success" | "warning" | "danger"> = {
  underweight: "warning",
  healthy: "success",
  overweight: "warning",
  obese: "danger",
};

// Neutral starting measurements for each unit system, never a target weight.
const INITIAL = {
  metric: { weight: 70, height: 170 },
  imperial: { weight: 154, height: 67 },
};

function parseValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export default function BmiCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();
  const { options, update, reset: resetOptions } = usePersistedOptions<{ system: UnitSystem }>(
    "toolpika:bmi-calculator",
    { system: DEFAULTS.system },
  );
  const system = options.system;
  const starting = system === "metric" ? INITIAL.metric : INITIAL.imperial;
  const [weight, setWeight] = useState(() => String(starting.weight));
  const [height, setHeight] = useState(() => String(starting.height));

  const parsedWeight = parseValue(weight);
  const parsedHeight = parseValue(height);
  const hasValues = weight.trim().length > 0 && height.trim().length > 0;
  const invalid = (weight.trim().length > 0 && parsedWeight === null) ||
    (height.trim().length > 0 && parsedHeight === null);

  const calculation = useMemo(
    () =>
      parsedWeight !== null && parsedHeight !== null
        ? calculateBmi(parsedWeight, parsedHeight, system)
        : null,
    [parsedWeight, parsedHeight, system],
  );

  const errorCode: BmiErrorCode | undefined = calculation?.error?.code;
  const errorText = invalid
    ? `${tw("bmi-calculator.errorInvalid")} ${tw("bmi-calculator.fixInvalid")}`
    : errorCode === "OUT_OF_RANGE"
      ? `${tw("bmi-calculator.errorRange")} ${tw("bmi-calculator.fixRange")}`
      : errorCode === "INVALID_NUMBER"
        ? `${tw("bmi-calculator.errorInvalid")} ${tw("bmi-calculator.fixInvalid")}`
        : "";
  const ready = hasValues && !!calculation && !calculation.error && !invalid;
  const describedBy = errorText ? ERROR_ID : undefined;

  const formatter = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
    [locale],
  );

  const categoryLabel = useCallback(
    (category: BmiCategory) => {
      switch (category) {
        case "underweight":
          return tw("bmi-calculator.categoryUnderweight");
        case "healthy":
          return tw("bmi-calculator.categoryHealthy");
        case "overweight":
          return tw("bmi-calculator.categoryOverweight");
        case "obese":
          return tw("bmi-calculator.categoryObese");
      }
    },
    [tw],
  );

  const reportText = useMemo(() => {
    if (!ready || !calculation) return "";
    const report = formatBmiReport(calculation, categoryLabel(calculation.category), {
      title: tw("bmi-calculator.reportTitle"),
      bmi: tw("bmi-calculator.reportBmi"),
      category: tw("bmi-calculator.reportCategory"),
      healthy: tw("bmi-calculator.reportHealthy"),
      formula: tw("bmi-calculator.reportFormula"),
      note: tw("bmi-calculator.reportNote"),
      unit: system === "metric"
        ? tw("bmi-calculator.unitKg")
        : tw("bmi-calculator.unitLb"),
    });
    const rule = system === "metric"
      ? tw("bmi-calculator.formulaRuleMetric")
      : tw("bmi-calculator.formulaRuleImperial");
    return `${report}\n${tw("bmi-calculator.formulaTitle")}: ${rule}`;
  }, [ready, calculation, categoryLabel, tw, system]);

  const handleCopyShortcut = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopyShortcut);

  const handleSample = () => {
    update({ system: DEFAULTS.system });
    setWeight(String(INITIAL.metric.weight));
    setHeight(String(INITIAL.metric.height));
  };

  const handleReset = () => {
    resetOptions();
    setWeight("");
    setHeight("");
  };

  const weightLabel = system === "metric"
    ? tw("bmi-calculator.weightKgLabel")
    : tw("bmi-calculator.weightLbLabel");
  const heightLabel = system === "metric"
    ? tw("bmi-calculator.heightCmLabel")
    : tw("bmi-calculator.heightInLabel");
  return (
    <ProtoCalculatorCard
      slug="bmi-calculator"
      title={tw("bmi-calculator.title")}
      icon="Gauge"
      sampleLabel={tw("bmi-calculator.trySample")}
      resetLabel={tw("bmi-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      unitSwitch={{
        metricLabel: tw("bmi-calculator.metric"),
        imperialLabel: tw("bmi-calculator.imperial"),
        value: system,
        onChange: (next) => {
          const systemNext = next as UnitSystem;
          update({ system: systemNext });
          const values = systemNext === "metric" ? INITIAL.metric : INITIAL.imperial;
          setWeight(String(values.weight));
          setHeight(String(values.height));
        },
      }}
      fields={[
        {
          id: "tp-bmi-weight",
          label: weightLabel,
          value: weight,
          onChange: setWeight,
          suffix: system === "metric" ? tw("bmi-calculator.unitKg") : tw("bmi-calculator.unitLb"),
        },
        {
          id: "tp-bmi-height",
          label: heightLabel,
          value: height,
          onChange: setHeight,
          suffix: system === "metric" ? "cm" : "in",
        },
      ]}
      resultEyebrow={tw("bmi-calculator.bmiLabel")}
      resultPill={calculation && !calculation.error ? categoryLabel(calculation.category) : ""}
      hero={ready && calculation ? formatter.format(calculation.bmi) : ""}
      stats={[
        { label: tw("bmi-calculator.healthyRangeLabel"), value: calculation && !calculation.error ? `${formatter.format(calculation.healthyWeight.min)} - ${formatter.format(calculation.healthyWeight.max)} ${system === "metric" ? tw("bmi-calculator.unitKg") : tw("bmi-calculator.unitLb")}` : "" },
        { label: tw("bmi-calculator.reportCategory"), value: calculation && !calculation.error ? categoryLabel(calculation.category) : "" },
        { label: tw("bmi-calculator.formulaTitle"), value: system === "metric" ? tw("bmi-calculator.formulaRuleMetric") : tw("bmi-calculator.formulaRuleImperial") },
      ]}
      formula={calculation?.formula ?? ""}
      note={tw("bmi-calculator.note")}
      error={errorText}
    />
  );
}
