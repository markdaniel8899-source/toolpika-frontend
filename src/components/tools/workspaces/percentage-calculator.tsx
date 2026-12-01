"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Copy, Percent } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DownloadButton,
  SegmentedControl,
  ToolEmpty,
  ToolField,
  ToolPane,
  ToolShell,
  useCopyFeedback,
  useCopyShortcut,
} from "@/components/tools/workspace-ui";
import {
  calculate,
  DEFAULTS,
  type CalculationError,
  type Mode,
} from "./percentage-calculator.logic";

const ERROR_ID = "tp-percentage-error";

function parseValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export default function PercentageCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();
  const [mode, setMode] = useState<Mode>(DEFAULTS.mode);
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const { copied, copy, reset } = useCopyFeedback();

  const parsedA = parseValue(a);
  const parsedB = parseValue(b);
  const invalidA = a.trim().length > 0 && parsedA === null;
  const invalidB = b.trim().length > 0 && parsedB === null;
  const calculation = useMemo(
    () =>
      parsedA !== null && parsedB !== null
        ? calculate(mode, parsedA, parsedB)
        : null,
    [mode, parsedA, parsedB],
  );

  const formatter = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        maximumFractionDigits: 2,
      }),
    [locale],
  );
  const formatted =
    calculation && !calculation.error
      ? formatter.format(calculation.value)
      : "";

  const resultText = useMemo(() => {
    if (!calculation || calculation.error || !formatted) return "";
    const lines = [`${tw("percentage-calculator.resultLabel")}: ${formatted}`];
    if (calculation.formula) {
      lines.push(`${tw("percentage-calculator.formulaLabel")}: ${calculation.formula}`);
    }
    return lines.join("\n");
  }, [calculation, formatted, tw]);

  const handleCopy = useCallback(() => {
    if (resultText) void copy(resultText);
  }, [copy, resultText]);
  useCopyShortcut(handleCopy);

  const handleSample = () => {
    setMode(DEFAULTS.mode);
    setA(String(DEFAULTS.a));
    setB(String(DEFAULTS.b));
    reset();
  };

  const handleReset = () => {
    setMode(DEFAULTS.mode);
    setA("");
    setB("");
    reset();
  };

  const hasValues = a.trim().length > 0 && b.trim().length > 0;
  const xLabel =
    mode === "percentOf" ? "Percentage" :
    mode === "whatPercent" ? "Part value" :
    mode === "percentChange" ? "Old value" : "Base value";
  const yLabel =
    mode === "percentOf" ? "Base value" :
    mode === "whatPercent" ? "Total value" :
    mode === "percentChange" ? "New value" : "Percentage";
  const invalid = invalidA || invalidB;
  const error: CalculationError | undefined = calculation?.error;
  const errorText = invalid
    ? `${tw("percentage-calculator.errorInvalid")} ${tw("percentage-calculator.fixInvalid")}`
    : error
      ? `${tw("percentage-calculator.errorDivision")} ${tw("percentage-calculator.fixDivision")}`
      : "";
  const describedBy = errorText ? ERROR_ID : undefined;
  const errorHint = invalid
    ? tw("percentage-calculator.fixInvalid")
    : tw("percentage-calculator.fixDivision");
  return (
    <ProtoCalculatorCard
      slug="percentage-calculator"
      title={tw("percentage-calculator.title")}
      icon="Percent"
      sampleLabel={tw("percentage-calculator.trySample")}
      resetLabel={tw("percentage-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      tabs={[
        { value: "percentOf", label: tw("percentage-calculator.modePercentOf") },
        { value: "whatPercent", label: tw("percentage-calculator.modeWhatPercent") },
        { value: "percentChange", label: tw("percentage-calculator.modePercentChange") },
        { value: "increaseBy", label: tw("percentage-calculator.modeIncreaseBy") },
        { value: "decreaseBy", label: tw("percentage-calculator.modeDecreaseBy") },
      ]}
      tabValue={mode}
      onTabChange={(next) => { setMode(next as Mode); reset(); }}
      fields={[
        {
          id: "tp-percentage-a",
          label: xLabel,
          value: a,
          onChange: (value) => { setA(value); reset(); },
          suffix: mode === "percentOf" ? "%" : undefined,
          placeholder: String(DEFAULTS.a),
        },
        {
          id: "tp-percentage-b",
          label: yLabel,
          value: b,
          onChange: (value) => { setB(value); reset(); },
          suffix: mode === "increaseBy" || mode === "decreaseBy" ? "%" : undefined,
          placeholder: String(DEFAULTS.b),
        },
      ]}
      resultEyebrow={tw("percentage-calculator.resultLabel")}
      resultPill={t("result")}
      hero={formatted}
      stats={[
        { label: tw("percentage-calculator.modePercentOf"), value: calculation && !calculation.error ? `${formatter.format(parsedA ?? 0)}% x ${formatter.format(parsedB ?? 0)}` : "" },
        { label: tw("percentage-calculator.modeWhatPercent"), value: calculation && !calculation.error ? `${formatter.format(parsedA ?? 0)} / ${formatter.format(parsedB ?? 0)}` : "" },
        { label: t("result"), value: formatted },
      ]}
      formula={calculation?.formula ?? tw("percentage-calculator.formulaLabel")}
      error={errorText}
    />
  );
}
