"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Calculator } from "lucide-react";
import {
  CopyButton,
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
  calculateProfit,
  DEFAULTS,
  TARGET_LIMITS,
  type ProfitMode,
} from "./profit-margin-calculator.logic";

const ERROR_ID = "tp-profit-margin-error";

function parseValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export default function ProfitMarginCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();
  const { options, update, reset: resetOptions } = usePersistedOptions<{ mode: ProfitMode }>(
    "toolpika:profit-margin-calculator",
    { mode: DEFAULTS.mode },
  );
  const mode = options.mode;

  const [cost, setCost] = useState("");
  const [sellingPrice, setSellingPrice] = useState("");
  const [target, setTarget] = useState("");

  const parsedCost = parseValue(cost);
  const parsedPrice = parseValue(sellingPrice);
  const parsedTarget = parseValue(target);
  const hasValues = cost.trim() !== "" && sellingPrice.trim() !== "" && target.trim() !== "";
  const invalid = [cost, sellingPrice, target].some(
    (value) => value.trim() !== "" && parseValue(value) === null,
  );

  const calculation = useMemo(
    () =>
      parsedCost !== null && parsedPrice !== null && parsedTarget !== null
        ? calculateProfit({
            cost: parsedCost,
            sellingPrice: parsedPrice,
            mode,
            target: parsedTarget,
          })
        : null,
    [parsedCost, parsedPrice, parsedTarget, mode],
  );

  const errorCode = calculation?.error?.code;
  const errorText = invalid || errorCode === "INVALID_NUMBER"
    ? `${tw("profit-margin-calculator.errorInvalid")} ${tw("profit-margin-calculator.fixInvalid")}`
    : errorCode === "ZERO_VALUE"
      ? `${tw("profit-margin-calculator.errorZero")} ${tw("profit-margin-calculator.fixZero")}`
      : errorCode === "TARGET_RANGE"
        ? `${tw("profit-margin-calculator.errorTarget")} ${tw("profit-margin-calculator.fixTarget", { max: TARGET_LIMITS[mode] })}`
        : "";
  const describedBy = errorText ? ERROR_ID : undefined;
  const ready = hasValues && !!calculation && !calculation.error && !invalid;

  const money = useMemo(
    () => new Intl.NumberFormat(locale, { style: "currency", currency: "USD" }),
    [locale],
  );
  const percent = useMemo(
    () => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [locale],
  );

  const reportText = useMemo(() => {
    if (!ready || !calculation) return "";
    return [
      tw("profit-margin-calculator.summaryLabel"),
      `${tw("profit-margin-calculator.heroLabel")}: ${money.format(calculation.netProfit)}`,
      `${tw("profit-margin-calculator.marginLabel")}: ${percent.format(calculation.grossMargin)}%`,
      `${tw("profit-margin-calculator.markupLabel")}: ${percent.format(calculation.markup)}%`,
      `${tw("profit-margin-calculator.targetPriceLabel")}: ${money.format(calculation.targetPrice)}`,
      `${tw("profit-margin-calculator.gapLabel")}: ${money.format(calculation.gap)}`,
      "",
      tw("profit-margin-calculator.marginFormula"),
      tw("profit-margin-calculator.markupFormula"),
    ].join("\n");
  }, [ready, calculation, money, percent, tw]);

  const handleCopy = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopy);

  const handleSample = () => {
    update({ mode: DEFAULTS.mode });
    setCost(String(DEFAULTS.cost));
    setSellingPrice(String(DEFAULTS.sellingPrice));
    setTarget(String(DEFAULTS.target));
  };

  const handleReset = () => {
    resetOptions();
    setCost("");
    setSellingPrice("");
    setTarget("");
  };

  const modeChanged = (next: ProfitMode) => {
    update({ mode: next });
  };

  const targetLabel = mode === "margin"
    ? tw("profit-margin-calculator.targetMarginLabel")
    : tw("profit-margin-calculator.targetMarkupLabel");
  const targetHint = mode === "margin"
    ? tw("profit-margin-calculator.targetMarginHint")
    : tw("profit-margin-calculator.targetMarkupHint");
  return (
    <ProtoCalculatorCard
      slug="profit-margin-calculator"
      title={tw("profit-margin-calculator.title")}
      icon="TrendingUp"
      sampleLabel={tw("profit-margin-calculator.trySample")}
      resetLabel={tw("profit-margin-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      tabs={[
        { value: "margin", label: tw("profit-margin-calculator.modeMargin") },
        { value: "markup", label: tw("profit-margin-calculator.modeMarkup") },
      ]}
      tabValue={mode}
      onTabChange={(next) => modeChanged(next as ProfitMode)}
      fields={[
        { id: "tp-profit-cost", label: tw("profit-margin-calculator.costLabel"), value: cost, onChange: setCost },
        { id: "tp-profit-price", label: tw("profit-margin-calculator.priceLabel"), value: sellingPrice, onChange: setSellingPrice },
        { id: "tp-profit-target", label: targetLabel, value: target, onChange: setTarget, suffix: "%" },
      ]}
      extraInputs={<p className="tp-pc-note">{targetHint}</p>}
      resultEyebrow={tw("profit-margin-calculator.heroLabel")}
      resultPill={tw("profit-margin-calculator.summaryLabel")}
      hero={ready && calculation ? money.format(calculation.netProfit) : ""}
      stats={[
        { label: tw("profit-margin-calculator.marginLabel"), value: ready && calculation ? `${percent.format(calculation.grossMargin)}%` : "" },
        { label: tw("profit-margin-calculator.markupLabel"), value: ready && calculation ? `${percent.format(calculation.markup)}%` : "" },
        { label: tw("profit-margin-calculator.targetPriceLabel"), value: ready && calculation ? money.format(calculation.targetPrice) : "" },
      ]}
      formula={mode === "margin" ? tw("profit-margin-calculator.marginFormula") : tw("profit-margin-calculator.markupFormula")}
      error={errorText}
    />
  );
}
