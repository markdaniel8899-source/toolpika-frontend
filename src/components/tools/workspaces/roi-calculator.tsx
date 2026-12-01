"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { ToolTrustBadges } from "@/components/tools/tool-trust-badges";
import { WishlistButton } from "@/components/tools/wishlist-button";
import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { ToolIcon } from "@/components/tools/tool-icon";
import {
  CopyButton,
  DownloadButton,
  FieldHint,
  NumberStepper,
  ToolEmpty,
  ToolField,
  ToolFormulaNote,
  useCopyShortcut,
} from "@/components/tools/workspace-ui";
import { calculateRoi, type RoiErrorCode } from "./roi-calculator.logic";

const ERROR_ID = "tp-roi-error";

export default function RoiCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();

  const [investment, setInvestment] = useState("");
  const [returnedValue, setReturnedValue] = useState("");
  const [years, setYears] = useState("");

  const calculation = useMemo(
    () => calculateRoi({ investment, returnedValue, years }),
    [investment, returnedValue, years],
  );

  const errorText = (() => {
    const code: RoiErrorCode | undefined = calculation.error?.code;
    switch (code) {
      case "EMPTY_INVESTMENT":
        return `${tw("roi-calculator.errorEmptyInvestment")} ${tw("roi-calculator.fixInvestment")}`;
      case "INVALID_INVESTMENT":
        return `${tw("roi-calculator.errorInvalidInvestment")} ${tw("roi-calculator.fixInvestment")}`;
      case "ZERO_INVESTMENT":
        return `${tw("roi-calculator.errorZeroInvestment")} ${tw("roi-calculator.fixInvestment")}`;
      case "EMPTY_RETURNED":
        return `${tw("roi-calculator.errorEmptyReturned")} ${tw("roi-calculator.fixReturned")}`;
      case "INVALID_RETURNED":
        return `${tw("roi-calculator.errorInvalidReturned")} ${tw("roi-calculator.fixReturned")}`;
      case "EMPTY_YEARS":
        return `${tw("roi-calculator.errorEmptyYears")} ${tw("roi-calculator.fixYears")}`;
      case "INVALID_YEARS":
        return `${tw("roi-calculator.errorInvalidYears")} ${tw("roi-calculator.fixYears")}`;
      case "YEARS_OUT_OF_RANGE":
        return `${tw("roi-calculator.errorYearsRange")} ${tw("roi-calculator.fixYears")}`;
      default:
        return "";
    }
  })();

  const describedBy = errorText ? ERROR_ID : undefined;
  const ready = !errorText && calculation.roi !== null;
  const roi = calculation.roi ?? 0;
  const positive = roi >= 0;

  const nf = useMemo(
    () => new Intl.NumberFormat(locale, { style: "currency", currency: "USD", maximumFractionDigits: 2 }),
    [locale],
  );
  const number = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }),
    [locale],
  );

  const reportText = useMemo(() => {
    if (!ready) return "";
    return [
      tw("roi-calculator.reportTitle"),
      `${tw("roi-calculator.heroLabel")}: ${number.format(roi)}%`,
      `${tw("roi-calculator.netProfitLabel")}: ${nf.format(calculation.netGain ?? 0)}`,
      `${tw("roi-calculator.endingLabel")}: ${nf.format(calculation.endingValue ?? 0)}`,
      `${tw("roi-calculator.multipleLabel")}: ${number.format(calculation.multiple ?? 0)}x`,
      `${tw("roi-calculator.cagrLabel")}: ${calculation.cagr === null ? tw("roi-calculator.notAvailable") : `${number.format(calculation.cagr)}%`}`,
    ].join("\n");
  }, [ready, roi, calculation, number, nf, tw]);

  const handleCopyShortcut = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopyShortcut);

  const handleSample = () => {
    setInvestment("10000");
    setReturnedValue("14500");
    setYears("3");
  };

  const handleClear = () => {
    setInvestment("");
    setReturnedValue("");
    setYears("");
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
      slug="roi-calculator"
      title={tw("roi-calculator.title")}
      icon="TrendingUp"
      sampleLabel={tw("roi-calculator.trySample")}
      resetLabel={tw("roi-calculator.reset")}
      onSample={handleSample}
      onReset={handleClear}
      fields={[
        { id: "tp-roi-investment", label: tw("roi-calculator.investmentLabel"), value: investment, onChange: setInvestment },
        { id: "tp-roi-returned", label: tw("roi-calculator.returnedLabel"), value: returnedValue, onChange: setReturnedValue },
        { id: "tp-roi-years", label: tw("roi-calculator.yearsLabel"), value: years, onChange: setYears, suffix: "yr" },
      ]}
      resultEyebrow={tw("roi-calculator.heroLabel")}
      resultPill={`${years || 0} yr`}
      hero={ready ? number.format(roi) : ""}
      heroUnit="%"
      stats={[
        { label: tw("roi-calculator.netProfitLabel"), value: ready && calculation.netGain !== null ? nf.format(calculation.netGain) : tw("roi-calculator.notAvailable") },
        { label: tw("roi-calculator.endingLabel"), value: ready && calculation.endingValue !== null ? nf.format(calculation.endingValue) : tw("roi-calculator.notAvailable") },
        { label: tw("roi-calculator.cagrLabel"), value: calculation.cagr === null ? tw("roi-calculator.notAvailable") : `${number.format(calculation.cagr)}%` },
      ]}
      formula={ready ? `${nf.format(calculation.endingValue ?? 0)} - ${nf.format(Number(investment) || 0)} = ${number.format(roi)}%` : tw("roi-calculator.formulaReturned")}
      note={tw("roi-calculator.formulaNote")}
      error={errorText}
    />
  );
}
