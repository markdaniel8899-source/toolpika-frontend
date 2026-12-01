"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";
import { CALCULATOR_DRAWERS } from "@/lib/tools/calculator-chrome";

import { useCallback, useMemo, useState } from "react";
import { CalculatorDetailDrawer } from "@/components/tools/calculator-detail-drawer";
import { useLocale, useTranslations } from "next-intl";
import { Calculator } from "lucide-react";
import { ThemedSelect } from "@/components/ui/themed-select";
import {
  CopyButton,
  DownloadButton,
  NumberStepper,
  Stat,
  ToggleSwitch,
  ToolEmpty,
  ToolField,
  ToolPane,
  ToolShell,
  useCopyFeedback,
  useCopyShortcut,
} from "@/components/tools/workspace-ui";
import {
  calculateCompound,
  DEFAULTS,
} from "./compound-interest-calculator.logic";

const ERROR_ID = "tp-ci-error";

// A neutral example, never a suggested rate or term. The logic file keeps its
// own defaults for reference, so the starting point lives here in the UI.
const INITIAL = { ...DEFAULTS, annualRate: 10 };

function parseValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export default function CompoundInterestCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();
  const [principal, setPrincipal] = useState(String(INITIAL.principal));
  const [rate, setRate] = useState(String(INITIAL.annualRate));
  const [years, setYears] = useState(String(INITIAL.years));
  const [compounds, setCompounds] = useState(String(INITIAL.compoundsPerYear));
  const [frequency, setFrequency] = useState(String(INITIAL.compoundsPerYear));
  const [showSchedule, setShowSchedule] = useState(true);
  const { copy, reset } = useCopyFeedback();

  const frequencyOptions = useMemo(
    () => [
      { value: "1", label: tw("compound-interest-calculator.frequencyAnnual") },
      { value: "2", label: tw("compound-interest-calculator.frequencySemiannual") },
      { value: "4", label: tw("compound-interest-calculator.frequencyQuarterly") },
      { value: "12", label: tw("compound-interest-calculator.frequencyMonthly") },
      { value: "52", label: tw("compound-interest-calculator.frequencyWeekly") },
      { value: "365", label: tw("compound-interest-calculator.frequencyDaily") },
      { value: "custom", label: tw("compound-interest-calculator.frequencyCustom") },
    ],
    [tw],
  );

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
    const parsedYears = parseValue(years);
    const parsedCompounds = parseValue(compounds);
    if (
      parsedPrincipal === null ||
      parsedRate === null ||
      parsedYears === null ||
      parsedCompounds === null
    ) {
      return null;
    }
    return calculateCompound({
      principal: parsedPrincipal,
      annualRate: parsedRate,
      years: parsedYears,
      compoundsPerYear: parsedCompounds,
    });
  }, [principal, rate, years, compounds]);

  const allFilled =
    principal.trim().length > 0 &&
    rate.trim().length > 0 &&
    years.trim().length > 0 &&
    compounds.trim().length > 0;
  const invalid = [principal, rate, years, compounds].some(
    (value) => value.trim().length > 0 && parseValue(value) === null
  );

  const errorText = invalid
    ? tw("compound-interest-calculator.errorInvalid")
    : result?.error === "INVALID_RANGE"
      ? tw("compound-interest-calculator.errorRange")
      : result?.error === "TOO_LARGE"
        ? tw("compound-interest-calculator.errorTooLarge")
        : "";
  const describedBy = errorText ? ERROR_ID : undefined;

  const reportText = useMemo(() => {
    if (!result || result.error || !allFilled) return "";
    const lines = [
      tw("compound-interest-calculator.summaryLabel"),
      `${tw("compound-interest-calculator.finalAmountLabel")}: ${fmt.format(result.finalAmount)}`,
      `${tw("compound-interest-calculator.interestLabel")}: ${fmt.format(result.interestEarned)}`,
      `${tw("compound-interest-calculator.effectiveRateLabel")}: ${fmt.format(result.effectiveAnnualRate)}%`,
      `${tw("compound-interest-calculator.formulaTitle")}: ${tw("compound-interest-calculator.formula")}`,
    ];
    if (showSchedule) {
      lines.push(
        "",
        tw("compound-interest-calculator.tableTitle"),
        [
          tw("compound-interest-calculator.columnYear"),
          tw("compound-interest-calculator.columnOpening"),
          tw("compound-interest-calculator.columnInterest"),
          tw("compound-interest-calculator.columnClosing"),
        ].join(" | "),
        ...result.years.map((row) =>
          [
            String(row.year),
            fmt.format(row.opening),
            fmt.format(row.interest),
            fmt.format(row.closing),
          ].join(" | ")
        ),
      );
    }
    return lines.join("\n");
  }, [result, allFilled, fmt, showSchedule, tw]);

  const handleCopy = useCallback(() => {
    if (reportText) void copy(reportText);
  }, [copy, reportText]);
  useCopyShortcut(handleCopy);

  const handleSample = useCallback(() => {
    setPrincipal(String(INITIAL.principal));
    setRate(String(INITIAL.annualRate));
    setYears(String(INITIAL.years));
    setCompounds(String(INITIAL.compoundsPerYear));
    setFrequency(String(INITIAL.compoundsPerYear));
    setShowSchedule(true);
    reset();
  }, [reset]);

  const handleReset = useCallback(() => {
    setPrincipal("");
    setRate("");
    setYears("");
    setCompounds("");
    setFrequency("12");
    setShowSchedule(true);
    reset();
  }, [reset]);

  const ready = Boolean(result && !result.error && !errorText && allFilled);
  return (
    <ProtoCalculatorCard
      slug="compound-interest-calculator"
      title={tw("compound-interest-calculator.title")}
      icon="Calculator"
      sampleLabel={tw("compound-interest-calculator.trySample")}
      resetLabel={tw("compound-interest-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      fields={[
        { id: "tp-ci-principal", label: tw("compound-interest-calculator.principalLabel"), value: principal, onChange: setPrincipal, placeholder: String(INITIAL.principal) },
        { id: "tp-ci-rate", label: tw("compound-interest-calculator.rateLabel"), value: rate, onChange: setRate, suffix: "%" },
        { id: "tp-ci-years", label: tw("compound-interest-calculator.yearsLabel"), value: years, onChange: setYears, suffix: "yr" },
        { id: "tp-ci-compounds", label: tw("compound-interest-calculator.compoundsLabel"), value: compounds, onChange: setCompounds },
      ]}
      extraInputs={
        <div className="tp-pc-tabs" role="tablist" aria-label={tw("compound-interest-calculator.frequencyLabel")}>
          {frequencyOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={frequency === option.value}
              className={frequency === option.value ? "is-on" : ""}
              onClick={() => {
                setFrequency(option.value);
                if (option.value !== "custom") setCompounds(option.value);
                reset();
              }}
            >
              {option.label}
            </button>
          ))}
        </div>
      }
      resultEyebrow={tw("compound-interest-calculator.finalAmountLabel")}
      resultPill={`${rate}%`}
      hero={result && !result.error ? fmt.format(result.finalAmount) : ""}
      stats={[
        { label: tw("compound-interest-calculator.interestLabel"), value: result && !result.error ? fmt.format(result.interestEarned) : "" },
        { label: tw("compound-interest-calculator.effectiveRateLabel"), value: result && !result.error ? `${fmt.format(result.effectiveAnnualRate)}%` : "" },
        { label: "Growth", value: result && !result.error && parseValue(principal) ? `${(result.finalAmount / parseValue(principal)!).toFixed(2)}x` : "" },
      ]}
      formula={tw("compound-interest-calculator.formula")}
      error={errorText}
      drawer={
        result && !result.error
          ? {
              buttonLabel: "View full year-by-year schedule",
              ...CALCULATOR_DRAWERS["compound-interest-calculator"],
              rows: [
                [tw("compound-interest-calculator.columnYear"), tw("compound-interest-calculator.columnOpening"), tw("compound-interest-calculator.columnInterest"), tw("compound-interest-calculator.columnClosing")],
                ...result.years.slice(0, 3).map((row) => [String(row.year), fmt.format(row.opening), fmt.format(row.interest), fmt.format(row.closing)]),
              ],
            }
          : undefined
      }
    />
  );
}
