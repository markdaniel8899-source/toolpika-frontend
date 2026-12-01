"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Calculator } from "lucide-react";
import {
  CopyButton,
  NumberStepper,
  Stat,
  ToolEmpty,
  ToolField,
  ToolPane,
  ToolShell,
  useCopyShortcut,
} from "@/components/tools/workspace-ui";
import {
  calculateBreakEven,
  DEFAULTS,
} from "./break-even-calculator.logic";

const ERROR_ID = "tp-break-even-error";

function parseValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export default function BreakEvenCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();

  const [fixed, setFixed] = useState("");
  const [price, setPrice] = useState("");
  const [variable, setVariable] = useState("");

  const rawValues = [fixed, price, variable];
  const parsedFixed = parseValue(fixed);
  const parsedPrice = parseValue(price);
  const parsedVariable = parseValue(variable);
  const hasValues = rawValues.every((value) => value.trim() !== "");
  const invalid = rawValues.some(
    (value) => value.trim() !== "" && parseValue(value) === null,
  );

  const calculation = useMemo(
    () =>
      parsedFixed !== null && parsedPrice !== null && parsedVariable !== null
        ? calculateBreakEven({
            fixedCosts: parsedFixed,
            pricePerUnit: parsedPrice,
            variableCostPerUnit: parsedVariable,
          })
        : null,
    [parsedFixed, parsedPrice, parsedVariable],
  );

  const errorCode = calculation?.error?.code;
  const errorText = invalid || errorCode === "INVALID_NUMBER"
    ? `${tw("break-even-calculator.errorInvalid")} ${tw("break-even-calculator.fixInvalid")}`
    : errorCode === "ZERO_MARGIN"
      ? `${tw("break-even-calculator.errorZeroMargin")} ${tw("break-even-calculator.fixZeroMargin")}`
      : errorCode === "NEGATIVE_MARGIN"
        ? `${tw("break-even-calculator.errorNegativeMargin")} ${tw("break-even-calculator.fixNegativeMargin")}`
        : "";
  const describedBy = errorText ? ERROR_ID : undefined;
  const ready = hasValues && !!calculation && !calculation.error && !invalid;

  const money = useMemo(
    () => new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }),
    [locale],
  );
  const number = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }),
    [locale],
  );
  const percent = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }),
    [locale],
  );

  const reportText = useMemo(() => {
    if (!ready || !calculation) return "";
    return [
      tw("break-even-calculator.summaryLabel"),
      `${tw("break-even-calculator.heroLabel")}: ${number.format(calculation.units)}`,
      `${tw("break-even-calculator.revenueLabel")}: ${money.format(calculation.revenue)}`,
      `${tw("break-even-calculator.exactLabel")}: ${number.format(calculation.exactUnits)}`,
      `${tw("break-even-calculator.contributionLabel")}: ${money.format(calculation.contribution)}`,
      `${tw("break-even-calculator.ratioLabel")}: ${percent.format(calculation.ratio)}%`,
      "",
      tw("break-even-calculator.formula"),
    ].join("\n");
  }, [ready, calculation, money, number, percent, tw]);

  const handleCopy = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopy);

  const handleSample = () => {
    setFixed(String(DEFAULTS.fixedCosts));
    setPrice(String(DEFAULTS.pricePerUnit));
    setVariable(String(DEFAULTS.variableCostPerUnit));
  };

  const handleReset = () => {
    setFixed("");
    setPrice("");
    setVariable("");
  };

  const stepperProps = {
    min: 0,
    step: 1,
    inputMode: "decimal" as const,
    increaseLabel: t("stepUp"),
    decreaseLabel: t("stepDown"),
    describedBy,
  };
  return (
    <ProtoCalculatorCard
      slug="break-even-calculator"
      title={tw("break-even-calculator.title")}
      icon="Scale"
      sampleLabel={tw("break-even-calculator.trySample")}
      resetLabel={tw("break-even-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      fields={[
        { id: "tp-be-fixed", label: tw("break-even-calculator.fixedLabel"), value: fixed, onChange: setFixed },
        { id: "tp-be-price", label: tw("break-even-calculator.priceLabel"), value: price, onChange: setPrice },
        { id: "tp-be-variable", label: tw("break-even-calculator.variableLabel"), value: variable, onChange: setVariable },
      ]}
      resultEyebrow={tw("break-even-calculator.heroLabel")}
      resultPill={ready && calculation ? `${percent.format(calculation.ratio)}% margin` : ""}
      hero={ready && calculation ? number.format(calculation.units) : ""}
      stats={[
        { label: tw("break-even-calculator.revenueLabel"), value: ready && calculation ? money.format(calculation.revenue) : "" },
        { label: tw("break-even-calculator.contributionLabel"), value: ready && calculation ? money.format(calculation.contribution) : "" },
        { label: tw("break-even-calculator.exactLabel"), value: ready && calculation ? number.format(calculation.exactUnits) : "" },
      ]}
      formula={tw("break-even-calculator.formula")}
      error={errorText}
    />
  );
}
