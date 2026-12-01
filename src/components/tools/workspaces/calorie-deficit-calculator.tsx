"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { TrendingUp } from "lucide-react";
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
} from "@/components/tools/workspace-ui";
import {
  calculateDeficit,
  DEFAULT_DEFICIT_INPUT,
  formatDeficitReport,
  type DeficitDirection,
  type DeficitErrorCode,
  type DeficitInput,
  type DeficitMode,
  type PaceCode,
} from "./calorie-deficit-calculator.logic";

const ERROR_ID = "tp-deficit-error";

// A neutral worked example, never a personal plan.
const SAMPLE: DeficitInput = {
  currentWeight: 82,
  targetWeight: 74,
  mode: "deficit",
  dailyKcal: 500,
};

function parseValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export default function CalorieDeficitCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();

  const [currentWeight, setCurrentWeight] = useState("");
  const [targetWeight, setTargetWeight] = useState("");
  const [mode, setMode] = useState<DeficitMode>(DEFAULT_DEFICIT_INPUT.mode);
  const [dailyKcal, setDailyKcal] = useState("");

  const parsedCurrent = parseValue(currentWeight);
  const parsedTarget = parseValue(targetWeight);
  const parsedDaily = parseValue(dailyKcal);
  const allFilled =
    currentWeight.trim().length > 0 &&
    targetWeight.trim().length > 0 &&
    dailyKcal.trim().length > 0;
  const invalid = [currentWeight, targetWeight, dailyKcal].some(
    (value) => value.trim().length > 0 && parseValue(value) === null,
  );

  const calculation = useMemo(
    () =>
      parsedCurrent !== null && parsedTarget !== null && parsedDaily !== null
        ? calculateDeficit({
            currentWeight: parsedCurrent,
            targetWeight: parsedTarget,
            mode,
            dailyKcal: parsedDaily,
          })
        : null,
    [parsedCurrent, parsedTarget, parsedDaily, mode],
  );

  const errorCode: DeficitErrorCode | undefined = calculation?.error;
  const errorText = invalid
    ? `${tw("calorie-deficit-calculator.errorInvalid")} ${tw("calorie-deficit-calculator.fixInvalid")}`
    : errorCode === "OUT_OF_RANGE"
      ? `${tw("calorie-deficit-calculator.errorRange")} ${tw("calorie-deficit-calculator.fixRange")}`
      : errorCode === "SAME_WEIGHT"
        ? `${tw("calorie-deficit-calculator.errorSame")} ${tw("calorie-deficit-calculator.fixSame")}`
        : errorCode === "ZERO_CHANGE"
          ? `${tw("calorie-deficit-calculator.errorZero")} ${tw("calorie-deficit-calculator.fixZero")}`
          : errorCode === "WRONG_DIRECTION"
            ? `${tw("calorie-deficit-calculator.errorDirection")} ${tw("calorie-deficit-calculator.fixDirection")}`
            : "";
  const ready = Boolean(allFilled && calculation && !calculation.error && !errorText);
  const describedBy = errorText ? ERROR_ID : undefined;

  const whole = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }),
    [locale],
  );
  const oneDecimal = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    [locale],
  );
  const twoDecimals = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [locale],
  );

  const modeOptions = useMemo<{ value: DeficitMode; label: string }[]>(
    () => [
      { value: "deficit", label: tw("calorie-deficit-calculator.modeDeficit") },
      { value: "surplus", label: tw("calorie-deficit-calculator.modeSurplus") },
    ],
    [tw],
  );

  const paceLabels = useMemo<Record<PaceCode, string>>(
    () => ({
      slow: tw("calorie-deficit-calculator.paceSlow"),
      gentle: tw("calorie-deficit-calculator.paceGentle"),
      steady: tw("calorie-deficit-calculator.paceSteady"),
      aggressive: tw("calorie-deficit-calculator.paceAggressive"),
    }),
    [tw],
  );

  const directionLabels = useMemo<Record<DeficitDirection, string>>(
    () => ({
      lose: tw("calorie-deficit-calculator.directionLose"),
      gain: tw("calorie-deficit-calculator.directionGain"),
    }),
    [tw],
  );

  const reportText = useMemo(() => {
    if (!ready || !calculation) return "";
    return formatDeficitReport(
      calculation,
      {
        currentWeight: parsedCurrent ?? 0,
        targetWeight: parsedTarget ?? 0,
        mode,
        dailyKcal: parsedDaily ?? 0,
      },
      {
        title: tw("calorie-deficit-calculator.reportTitle"),
        current: tw("calorie-deficit-calculator.currentWeightLabel"),
        target: tw("calorie-deficit-calculator.targetWeightLabel"),
        daily: tw("calorie-deficit-calculator.dailyLabel"),
        change: tw("calorie-deficit-calculator.weightChangeLabel"),
        gap: tw("calorie-deficit-calculator.totalLabel"),
        weeks: tw("calorie-deficit-calculator.weeksLabel"),
        days: tw("calorie-deficit-calculator.daysLabel"),
        weekly: tw("calorie-deficit-calculator.weeklyLabel"),
        paceTitle: tw("calorie-deficit-calculator.paceTitle"),
        pace: paceLabels,
        direction: directionLabels,
        unitKg: tw("calorie-deficit-calculator.unitKg"),
        unitKcal: tw("calorie-deficit-calculator.unitKcal"),
        unitWeeks: tw("calorie-deficit-calculator.unitWeeks"),
        unitDays: tw("calorie-deficit-calculator.unitDays"),
        note: tw("calorie-deficit-calculator.reportNote"),
      },
    );
  }, [ready, calculation, parsedCurrent, parsedTarget, parsedDaily, mode, tw, paceLabels, directionLabels]);

  const handleSample = () => {
    setCurrentWeight(String(SAMPLE.currentWeight));
    setTargetWeight(String(SAMPLE.targetWeight));
    setMode(SAMPLE.mode);
    setDailyKcal(String(SAMPLE.dailyKcal));
  };

  const handleReset = () => {
    setCurrentWeight("");
    setTargetWeight("");
    setMode(DEFAULT_DEFICIT_INPUT.mode);
    setDailyKcal("");
  };
  return (
    <ProtoCalculatorCard
      slug="calorie-deficit-calculator"
      title={tw("calorie-deficit-calculator.title")}
      icon="Flame"
      sampleLabel={tw("calorie-deficit-calculator.trySample")}
      resetLabel={tw("calorie-deficit-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      tabs={modeOptions}
      tabValue={mode}
      onTabChange={(next) => setMode(next as DeficitMode)}
      fields={[
        { id: "tp-deficit-current", label: tw("calorie-deficit-calculator.currentWeightLabel"), value: currentWeight, onChange: setCurrentWeight, suffix: tw("calorie-deficit-calculator.unitKg") },
        { id: "tp-deficit-target", label: tw("calorie-deficit-calculator.targetWeightLabel"), value: targetWeight, onChange: setTargetWeight, suffix: tw("calorie-deficit-calculator.unitKg") },
        { id: "tp-deficit-daily", label: tw("calorie-deficit-calculator.dailyLabel"), value: dailyKcal, onChange: setDailyKcal, suffix: tw("calorie-deficit-calculator.unitKcal") },
      ]}
      resultEyebrow={tw("calorie-deficit-calculator.weeklyLabel")}
      resultPill={ready && calculation ? paceLabels[calculation.pace] : ""}
      hero={ready && calculation ? oneDecimal.format(Math.abs(calculation.weeklyKg)) : ""}
      heroUnit={tw("calorie-deficit-calculator.unitKg")}
      stats={[
        { label: tw("calorie-deficit-calculator.weeksLabel"), value: ready && calculation ? whole.format(calculation.weeks) : "" },
        { label: tw("calorie-deficit-calculator.weightChangeLabel"), value: ready && calculation ? `${oneDecimal.format(Math.abs(calculation.weightChangeKg))} kg` : "" },
        { label: tw("calorie-deficit-calculator.paceTitle"), value: ready && calculation ? paceLabels[calculation.pace] : "" },
      ]}
      formula={ready && calculation ? `${whole.format(parsedDaily ?? 0)} x 7 / 7,700 = ${oneDecimal.format(Math.abs(calculation.weeklyKg))} kg` : tw("calorie-deficit-calculator.reportNote")}
      note={tw("calorie-deficit-calculator.reportNote")}
      error={errorText}
    />
  );
}
