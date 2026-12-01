"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Gauge } from "lucide-react";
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
  ACTIVITY_LEVELS,
  calculateProtein,
  DEFAULTS,
  formatProteinReport,
  GOALS,
  type Activity,
  type Goal,
  type ProteinError,
} from "./protein-target-calculator.logic";

const ERROR_ID = "tp-protein-error";

// A neutral worked example, not a recommended intake for anyone.
const INITIAL = { weight: 75, goal: "maintenance" as Goal, activity: "moderate" as Activity };

function parseValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export default function ProteinTargetCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();
  const { options, update, reset: resetOptions } = usePersistedOptions<{
    goal: Goal;
    activity: Activity;
  }>("toolpika:protein-target-calculator", {
    goal: DEFAULTS.goal,
    activity: DEFAULTS.activity,
  });
  const goal = options.goal;
  const activity = options.activity;

  const [weight, setWeight] = useState("");
  const parsedWeight = parseValue(weight);
  const allFilled = weight.trim().length > 0;
  const invalid = weight.trim().length > 0 && parsedWeight === null;

  const calculation = useMemo(
    () =>
      parsedWeight !== null
        ? calculateProtein({ weight: parsedWeight, goal, activity })
        : null,
    [parsedWeight, goal, activity],
  );

  const errorCode: ProteinError | undefined = calculation?.error;
  const errorText = invalid
    ? `${tw("protein-target-calculator.errorInvalid")} ${tw("protein-target-calculator.fixInvalid")}`
    : errorCode === "OUT_OF_RANGE"
      ? `${tw("protein-target-calculator.errorRange")} ${tw("protein-target-calculator.fixRange")}`
      : errorCode === "INVALID_NUMBER"
        ? `${tw("protein-target-calculator.errorInvalid")} ${tw("protein-target-calculator.fixInvalid")}`
        : "";
  const ready = Boolean(allFilled && calculation && !calculation.error && !invalid);
  const describedBy = errorText ? ERROR_ID : undefined;

  const whole = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }),
    [locale],
  );
  const decimal = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
    [locale],
  );

  const goalLabel = useCallback(
    (value: Goal) => {
      switch (value) {
        case "maintenance":
          return tw("protein-target-calculator.goalMaintenance");
        case "muscleGain":
          return tw("protein-target-calculator.goalMuscleGain");
        case "fatLoss":
          return tw("protein-target-calculator.goalFatLoss");
      }
    },
    [tw],
  );

  const activityLabel = useCallback(
    (value: Activity) => {
      switch (value) {
        case "low":
          return tw("protein-target-calculator.activityLow");
        case "moderate":
          return tw("protein-target-calculator.activityModerate");
        case "high":
          return tw("protein-target-calculator.activityHigh");
      }
    },
    [tw],
  );

  const goalOptions = useMemo(
    () => GOALS.map((value) => ({ value, label: goalLabel(value) })),
    [goalLabel],
  );
  const activityOptions = useMemo(
    () => ACTIVITY_LEVELS.map((value) => ({ value, label: activityLabel(value) })),
    [activityLabel],
  );

  const reportText = useMemo(() => {
    if (!ready || !calculation) return "";
    const report = formatProteinReport(calculation, {
      title: tw("protein-target-calculator.reportTitle"),
      perKg: tw("protein-target-calculator.perKgLabel"),
      perDay: tw("protein-target-calculator.perDayLabel"),
      target: tw("protein-target-calculator.targetLabel"),
      formula: tw("protein-target-calculator.formulaTitle"),
      unit: tw("protein-target-calculator.unitGram"),
      note: tw("protein-target-calculator.footnote"),
    });
    return [
      `${tw("protein-target-calculator.goalLabel")}: ${goalLabel(goal)}`,
      `${tw("protein-target-calculator.activityLabel")}: ${activityLabel(activity)}`,
      report,
    ].join("\n");
  }, [ready, calculation, tw, goalLabel, activityLabel, goal, activity]);

  const handleCopyShortcut = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopyShortcut);

  const handleSample = () => {
    update({ goal: INITIAL.goal, activity: INITIAL.activity });
    setWeight(String(INITIAL.weight));
  };

  const handleReset = () => {
    resetOptions();
    setWeight("");
  };
  return (
    <ProtoCalculatorCard
      slug="protein-target-calculator"
      title={tw("protein-target-calculator.title")}
      icon="Dumbbell"
      sampleLabel={tw("protein-target-calculator.trySample")}
      resetLabel={tw("protein-target-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      tabs={goalOptions}
      tabValue={goal}
      onTabChange={(next) => update({ goal: next as Goal })}
      fields={[
        { id: "tp-protein-weight", label: tw("protein-target-calculator.weightLabel"), value: weight, onChange: setWeight, suffix: "kg" },
      ]}
      extraInputs={
        <div className="tp-pc-field tp-pc-extra">
          <label htmlFor="tp-protein-activity">{tw("protein-target-calculator.activityLabel")}</label>
          <select
            id="tp-protein-activity"
            className="tp-pc-select"
            value={activity}
            onChange={(event) => update({ activity: event.target.value as Activity })}
          >
            {activityOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
      }
      resultEyebrow={tw("protein-target-calculator.targetLabel")}
      resultPill={goalLabel(goal)}
      hero={ready && calculation ? `${whole.format(calculation.perDay.min)} - ${whole.format(calculation.perDay.max)}` : ""}
      heroUnit={tw("protein-target-calculator.unitGram")}
      stats={[
        { label: tw("protein-target-calculator.perKgLabel"), value: ready && calculation ? `${decimal.format(calculation.perKg.min)} - ${decimal.format(calculation.perKg.max)} g` : "" },
        { label: tw("protein-target-calculator.targetLabel"), value: ready && calculation ? whole.format(calculation.target) : "" },
        { label: tw("protein-target-calculator.footnote"), value: activityLabel(activity) },
      ]}
      formula={ready && calculation ? calculation.formula : tw("protein-target-calculator.formulaTitle")}
      error={errorText}
    />
  );
}
