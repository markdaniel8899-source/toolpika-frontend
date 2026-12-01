"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";
import { CALCULATOR_DRAWERS } from "@/lib/tools/calculator-chrome";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Calculator } from "lucide-react";
import { CalculatorDetailDrawer } from "@/components/tools/calculator-detail-drawer";
import {
  CopyButton,
  DownloadButton,
  NumberStepper,
  SegmentedControl,
  Stat,
  ToggleSwitch,
  ToolEmpty,
  ToolField,
  ToolPane,
  ToolShell,
  useCopyFeedback,
  useCopyShortcut,
} from "@/components/tools/workspace-ui";
import { calculateEmi, DEFAULTS } from "./loan-emi-calculator.logic";

const ERROR_ID = "tp-emi-error";

function parseValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export default function LoanEmiCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();
  const [principal, setPrincipal] = useState(String(DEFAULTS.principal));
  const [rate, setRate] = useState(String(DEFAULTS.annualRate));
  const [tenure, setTenure] = useState(String(DEFAULTS.tenureMonths));
  const [tenureUnit, setTenureUnit] = useState<"months" | "years">("months");
  const [showAmortisation, setShowAmortisation] = useState(true);
  const { copy, reset } = useCopyFeedback();

  const fmt = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [locale]
  );

  const result = useMemo(() => {
    const parsedPrincipal = parseValue(principal);
    const parsedRate = parseValue(rate);
    const parsedTenure = parseValue(tenure);
    if (
      parsedPrincipal === null ||
      parsedRate === null ||
      parsedTenure === null
    ) {
      return null;
    }
    const tenureMonths = tenureUnit === "years" ? parsedTenure * 12 : parsedTenure;
    return calculateEmi({
      principal: parsedPrincipal,
      annualRate: parsedRate,
      tenureMonths,
    });
  }, [principal, rate, tenure, tenureUnit]);

  const allFilled =
    principal.trim().length > 0 &&
    rate.trim().length > 0 &&
    tenure.trim().length > 0;
  const invalid = [principal, rate, tenure].some(
    (value) => value.trim().length > 0 && parseValue(value) === null
  );

  const errorText = invalid
    ? tw("loan-emi-calculator.errorInvalid")
    : result?.error === "INVALID_RANGE"
      ? tw("loan-emi-calculator.errorRange")
      : result?.error === "TOO_LONG"
        ? tw("loan-emi-calculator.errorTooLong")
        : "";
  const describedBy = errorText ? ERROR_ID : undefined;

  const reportText = useMemo(() => {
    if (!result || result.error || !allFilled) return "";
    const lines = [
      tw("loan-emi-calculator.summaryLabel"),
      `${tw("loan-emi-calculator.emiLabel")}: ${fmt.format(result.emi)}`,
      `${tw("loan-emi-calculator.totalInterestLabel")}: ${fmt.format(result.totalInterest)}`,
      `${tw("loan-emi-calculator.totalPayableLabel")}: ${fmt.format(result.totalPayable)}`,
      `${tw("loan-emi-calculator.formulaTitle")}: ${tw("loan-emi-calculator.formula")}`,
    ];
    if (showAmortisation) {
      lines.push(
        "",
        tw("loan-emi-calculator.tableTitle"),
        [
          tw("loan-emi-calculator.columnMonth"),
          tw("loan-emi-calculator.columnPayment"),
          tw("loan-emi-calculator.columnInterest"),
          tw("loan-emi-calculator.columnPrincipal"),
          tw("loan-emi-calculator.columnBalance"),
        ].join(" | "),
        ...result.preview.map((row) =>
          [
            String(row.month),
            fmt.format(row.payment),
            fmt.format(row.interest),
            fmt.format(row.principalPaid),
            fmt.format(row.balance),
          ].join(" | ")
        ),
        "",
        tw("loan-emi-calculator.roundingNote"),
      );
    }
    return lines.join("\n");
  }, [result, allFilled, fmt, showAmortisation, tw]);

  const handleCopy = useCallback(() => {
    if (reportText) void copy(reportText);
  }, [copy, reportText]);
  useCopyShortcut(handleCopy);

  const handleSample = useCallback(() => {
    setPrincipal(String(DEFAULTS.principal));
    setRate(String(DEFAULTS.annualRate));
    setTenure(String(DEFAULTS.tenureMonths));
    setTenureUnit("months");
    setShowAmortisation(true);
    reset();
  }, [reset]);

  const handleReset = useCallback(() => {
    setPrincipal("");
    setRate("");
    setTenure("");
    setTenureUnit("months");
    setShowAmortisation(true);
    reset();
  }, [reset]);

  const ready = Boolean(result && !result.error && !errorText && allFilled);
  return (
    <ProtoCalculatorCard
      slug="loan-emi-calculator"
      title={tw("loan-emi-calculator.title")}
      icon="Calculator"
      sampleLabel={tw("loan-emi-calculator.trySample")}
      resetLabel={tw("loan-emi-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      tabs={[
        { value: "months", label: tw("loan-emi-calculator.tenureMonths") },
        { value: "years", label: tw("loan-emi-calculator.tenureYears") },
      ]}
      tabValue={tenureUnit}
      onTabChange={(next) => {
        const parsed = parseValue(tenure);
        if (parsed !== null) {
          setTenure(String(Math.round((next === "years" ? parsed / 12 : parsed * 12) * 100) / 100));
        }
        setTenureUnit(next as "months" | "years");
      }}
      fields={[
        { id: "tp-emi-principal", label: tw("loan-emi-calculator.principalLabel"), value: principal, onChange: setPrincipal },
        { id: "tp-emi-rate", label: tw("loan-emi-calculator.rateLabel"), value: rate, onChange: setRate, suffix: "%" },
        { id: "tp-emi-tenure", label: tw("loan-emi-calculator.tenureLabel"), value: tenure, onChange: setTenure, suffix: tenureUnit === "years" ? "yr" : "mo" },
      ]}
      resultEyebrow={tw("loan-emi-calculator.emiLabel")}
      resultPill={`${tenure} ${tenureUnit === "years" ? "yr" : "mo"}`}
      hero={result && !result.error ? fmt.format(result.emi) : ""}
      stats={[
        { label: tw("loan-emi-calculator.totalInterestLabel"), value: result && !result.error ? fmt.format(result.totalInterest) : "" },
        { label: tw("loan-emi-calculator.totalPayableLabel"), value: result && !result.error ? fmt.format(result.totalPayable) : "" },
        { label: tw("loan-emi-calculator.columnPayment"), value: result && !result.error ? String(Math.round(parseValue(tenure) ?? 0) * (tenureUnit === "years" ? 12 : 1)) : "" },
      ]}
      formula={tw("loan-emi-calculator.formula")}
      error={errorText}
      drawer={
        result && !result.error
          ? {
              buttonLabel: "View amortisation",
              ...CALCULATOR_DRAWERS["loan-emi-calculator"],
              rows: [
                [tw("loan-emi-calculator.columnMonth"), tw("loan-emi-calculator.columnPrincipal"), tw("loan-emi-calculator.columnInterest"), tw("loan-emi-calculator.columnBalance")],
                ...result.preview.slice(0, 3).map((row) => [String(row.month), fmt.format(row.principalPaid), fmt.format(row.interest), fmt.format(row.balance)]),
              ],
            }
          : undefined
      }
    />
  );
}
