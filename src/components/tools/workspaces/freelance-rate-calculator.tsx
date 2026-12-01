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
  calculateFreelanceRate,
  DEFAULTS,
  TAX_LIMIT,
} from "./freelance-rate-calculator.logic";

const ERROR_ID = "tp-freelance-rate-error";

function parseValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export default function FreelanceRateCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();

  const [income, setIncome] = useState("");
  const [weeks, setWeeks] = useState("");
  const [hoursWeek, setHoursWeek] = useState("");
  const [daysWeek, setDaysWeek] = useState("");
  const [expenses, setExpenses] = useState("");
  const [tax, setTax] = useState("");
  const [projectHours, setProjectHours] = useState("");

  const rawValues = [income, weeks, hoursWeek, daysWeek, expenses, tax, projectHours];
  const parsed = rawValues.map(parseValue);
  const hasValues = rawValues.every((value) => value.trim() !== "");
  const invalid = rawValues.some(
    (value) => value.trim() !== "" && parseValue(value) === null,
  );

  const calculation = useMemo(
    () =>
      parsed.every((value) => value !== null)
        ? calculateFreelanceRate({
            targetNetIncome: parsed[0] as number,
            billableWeeks: parsed[1] as number,
            billableHoursPerWeek: parsed[2] as number,
            billableDaysPerWeek: parsed[3] as number,
            annualExpenses: parsed[4] as number,
            taxBufferPercent: parsed[5] as number,
            hoursPerProject: parsed[6] as number,
          })
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [income, weeks, hoursWeek, daysWeek, expenses, tax, projectHours],
  );

  const errorCode = calculation?.error?.code;
  const errorText = invalid || errorCode === "INVALID_NUMBER"
    ? `${tw("freelance-rate-calculator.errorInvalid")} ${tw("freelance-rate-calculator.fixInvalid")}`
    : errorCode === "ZERO_TIME"
      ? `${tw("freelance-rate-calculator.errorZero")} ${tw("freelance-rate-calculator.fixZero")}`
      : errorCode === "TAX_RANGE"
        ? `${tw("freelance-rate-calculator.errorTax")} ${tw("freelance-rate-calculator.fixTax")}`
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

  const reportText = useMemo(() => {
    if (!ready || !calculation) return "";
    return [
      tw("freelance-rate-calculator.summaryLabel"),
      `${tw("freelance-rate-calculator.heroLabel")}: ${money.format(calculation.hourlyRate)}`,
      `${tw("freelance-rate-calculator.dailyLabel")}: ${money.format(calculation.dailyRate)}`,
      `${tw("freelance-rate-calculator.projectLabel")}: ${money.format(calculation.projectRate)}`,
      `${tw("freelance-rate-calculator.grossLabel")}: ${money.format(calculation.grossRevenue)}`,
      `${tw("freelance-rate-calculator.hoursLabel")}: ${number.format(calculation.billableHours)}`,
      "",
      tw("freelance-rate-calculator.formula"),
    ].join("\n");
  }, [ready, calculation, money, number, tw]);

  const handleCopy = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopy);

  const handleSample = () => {
    setIncome(String(DEFAULTS.targetNetIncome));
    setWeeks(String(DEFAULTS.billableWeeks));
    setHoursWeek(String(DEFAULTS.billableHoursPerWeek));
    setDaysWeek(String(DEFAULTS.billableDaysPerWeek));
    setExpenses(String(DEFAULTS.annualExpenses));
    setTax(String(DEFAULTS.taxBufferPercent));
    setProjectHours(String(DEFAULTS.hoursPerProject));
  };

  const handleReset = () => {
    setIncome("");
    setWeeks("");
    setHoursWeek("");
    setDaysWeek("");
    setExpenses("");
    setTax("");
    setProjectHours("");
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
      slug="freelance-rate-calculator"
      title={tw("freelance-rate-calculator.title")}
      icon="Briefcase"
      sampleLabel={tw("freelance-rate-calculator.trySample")}
      resetLabel={tw("freelance-rate-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      fields={[
        { id: "tp-free-income", label: tw("freelance-rate-calculator.incomeLabel"), value: income, onChange: setIncome },
        { id: "tp-free-weeks", label: tw("freelance-rate-calculator.weeksLabel"), value: weeks, onChange: setWeeks },
        { id: "tp-free-hours", label: tw("freelance-rate-calculator.hoursWeekLabel"), value: hoursWeek, onChange: setHoursWeek },
        { id: "tp-free-days", label: tw("freelance-rate-calculator.daysWeekLabel"), value: daysWeek, onChange: setDaysWeek },
        { id: "tp-free-expenses", label: tw("freelance-rate-calculator.expensesLabel"), value: expenses, onChange: setExpenses },
        { id: "tp-free-tax", label: tw("freelance-rate-calculator.taxLabel"), value: tax, onChange: setTax, suffix: "%" },
        { id: "tp-free-project", label: tw("freelance-rate-calculator.projectHoursLabel"), value: projectHours, onChange: setProjectHours },
      ]}
      resultEyebrow={tw("freelance-rate-calculator.heroLabel")}
      resultPill={`${weeks || 0} weeks`}
      hero={ready && calculation ? money.format(calculation.hourlyRate) : ""}
      stats={[
        { label: tw("freelance-rate-calculator.dailyLabel"), value: ready && calculation ? money.format(calculation.dailyRate) : "" },
        { label: tw("freelance-rate-calculator.projectLabel"), value: ready && calculation ? money.format(calculation.projectRate) : "" },
        { label: tw("freelance-rate-calculator.hoursLabel"), value: ready && calculation ? number.format(calculation.billableHours) : "" },
      ]}
      formula={tw("freelance-rate-calculator.formula")}
      error={errorText}
    />
  );
}
