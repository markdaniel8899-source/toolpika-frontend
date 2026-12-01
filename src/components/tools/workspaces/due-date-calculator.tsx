"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays } from "lucide-react";
import {
  CopyButton,
  DatePartsPicker,
  HeroValue,
  SegmentedControl,
  Stat,
  ToolBadge,
  ToolEmpty,
  ToolPane,
  ToolShell,
  useCopyShortcut,
  usePersistedOptions,
} from "@/components/tools/workspace-ui";
import {
  calculateDueDate,
  formatDueDateReport,
  type DueDateErrorCode,
  type DueDateInput,
  type DueDateMethod,
  type MilestoneKey,
  type TransferDay,
} from "./due-date-calculator.logic";

const ERROR_ID = "due-date-calculator-error";

function toDateString(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function DueDateCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();

  const { options, update, reset: resetOptions } = usePersistedOptions<{
    method: DueDateMethod;
    transferDay: string;
  }>("toolpika:due-date-calculator", { method: "lmp", transferDay: "5" });

  const [reference, setReference] = useState("");
  const [asOf, setAsOf] = useState("");

  useEffect(() => {
    const frame = requestAnimationFrame(() => setAsOf(toDateString(new Date())));
    return () => cancelAnimationFrame(frame);
  }, []);

  const transferDay = Number(options.transferDay) as TransferDay;
  const input = useMemo<DueDateInput>(
    () => ({ method: options.method, reference, transferDay, asOf }),
    [options.method, transferDay, reference, asOf],
  );
  const calculation = useMemo(() => calculateDueDate(input), [input]);
  const value = calculation.value;

  const numberFmt = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }),
    [locale],
  );
  const dateFmt = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }),
    [locale],
  );
  const formatDate = useCallback(
    (raw: string) => dateFmt.format(new Date(`${raw}T00:00:00Z`)),
    [dateFmt],
  );

  const errorCode: DueDateErrorCode | undefined = calculation.error?.code;
  const errorText =
    errorCode === "MISSING_REFERENCE" || errorCode === "MISSING_AS_OF"
      ? `${tw("due-date-calculator.errorMissing")} ${tw("due-date-calculator.fixMissing")}`
      : errorCode === "INVALID_REFERENCE" || errorCode === "INVALID_AS_OF"
        ? `${tw("due-date-calculator.errorInvalid")} ${tw("due-date-calculator.fixInvalid")}`
        : errorCode === "ORDER"
          ? `${tw("due-date-calculator.errorOrder")} ${tw("due-date-calculator.fixOrder")}`
          : "";
  const describedBy = errorText ? ERROR_ID : undefined;
  const ready = Boolean(value && !errorText);

  const milestoneLabels = useMemo<Record<MilestoneKey, string>>(
    () => ({
      firstTrimesterEnd: tw("due-date-calculator.milestoneFirstEnd"),
      midpoint: tw("due-date-calculator.milestoneMidpoint"),
      termStart: tw("due-date-calculator.milestoneTermStart"),
      termEnd: tw("due-date-calculator.milestoneTermEnd"),
    }),
    [tw],
  );

  const trimesterLabel = useMemo(() => {
    if (!value) return "";
    if (value.trimester === "first") return tw("due-date-calculator.trimesterFirst");
    if (value.trimester === "second") return tw("due-date-calculator.trimesterSecond");
    if (value.trimester === "third") return tw("due-date-calculator.trimesterThird");
    return tw("due-date-calculator.trimesterAfterDue");
  }, [value, tw]);

  const trimesterTone = useMemo(() => {
    if (!value) return "neutral" as const;
    if (value.trimester === "first") return "accent" as const;
    if (value.trimester === "second") return "success" as const;
    if (value.trimester === "third") return "warning" as const;
    return "danger" as const;
  }, [value]);

  const methodLabel = useCallback(
    (method: DueDateMethod) =>
      method === "lmp"
        ? tw("due-date-calculator.methodLmp")
        : method === "conception"
          ? tw("due-date-calculator.methodConception")
          : tw("due-date-calculator.methodIvf"),
    [tw],
  );

  const reportText = useMemo(() => {
    if (!ready || !value) return "";
    return formatDueDateReport(
      input,
      value,
      {
        title: tw("due-date-calculator.reportTitle"),
        method: tw("due-date-calculator.methodLabel"),
        reference: tw("due-date-calculator.referenceLabel"),
        asOf: tw("due-date-calculator.asOfLabel"),
        due: tw("due-date-calculator.heroLabel"),
        gestational: tw("due-date-calculator.gestationalLabel"),
        trimester: tw("due-date-calculator.trimesterLabel"),
        milestones: tw("due-date-calculator.milestoneTitle"),
        note: tw("due-date-calculator.note"),
      },
      methodLabel(input.method),
      trimesterLabel,
      milestoneLabels,
      formatDate,
    );
  }, [ready, value, input, tw, methodLabel, trimesterLabel, milestoneLabels, formatDate]);

  const handleCopyShortcut = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopyShortcut);

  const handleSample = () => {
    update({ method: "lmp", transferDay: "5" });
    setReference("2026-01-01");
    setAsOf(toDateString(new Date()));
  };
  const handleReset = () => {
    resetOptions();
    setReference("");
    setAsOf(toDateString(new Date()));
  };
  return (
    <ProtoCalculatorCard
      slug="due-date-calculator"
      title={tw("due-date-calculator.title")}
      icon="CalendarDays"
      sampleLabel={tw("due-date-calculator.trySample")}
      resetLabel={tw("due-date-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      tabs={[
        { value: "lmp", label: tw("due-date-calculator.methodLmp") },
        { value: "conception", label: tw("due-date-calculator.methodConception") },
        { value: "ivf", label: tw("due-date-calculator.methodIvf") },
      ]}
      tabValue={options.method}
      onTabChange={(next) => update({ method: next as DueDateMethod })}
      fields={[
        { id: "tp-due-reference", label: tw("due-date-calculator.referenceLabel"), value: reference, onChange: setReference, type: "date" },
        { id: "tp-due-asof", label: tw("due-date-calculator.asOfLabel"), value: asOf, onChange: setAsOf, type: "date" },
      ]}
      extraInputs={options.method === "ivf" ? (
        <div className="tp-pc-tabs" role="tablist" aria-label={tw("due-date-calculator.transferDayLabel")}>
          {(["2", "3", "5"] as const).map((day) => (
            <button
              key={day}
              type="button"
              aria-pressed={options.transferDay === day}
              className={options.transferDay === day ? "is-on" : ""}
              onClick={() => update({ transferDay: day })}
            >
              {tw(`due-date-calculator.transferDay${day}`)}
            </button>
          ))}
        </div>
      ) : undefined}
      resultEyebrow={tw("due-date-calculator.heroLabel")}
      resultPill={trimesterLabel}
      hero={ready && value ? formatDate(value.dueDate) : ""}
      stats={[
        { label: tw("due-date-calculator.gestationalLabel"), value: ready && value ? `${value.gestationalWeeks} wk ${value.gestationalDays} d` : "" },
        { label: tw("due-date-calculator.trimesterLabel"), value: trimesterLabel },
        { label: tw("due-date-calculator.daysUntilLabel"), value: ready && value ? numberFmt.format(value.daysUntilDue) : "" },
      ]}
      formula={ready && value ? `${methodLabel(options.method)} + 280 days = ${formatDate(value.dueDate)}` : tw("due-date-calculator.note")}
      note={tw("due-date-calculator.note")}
      error={errorText}
    />
  );
}
