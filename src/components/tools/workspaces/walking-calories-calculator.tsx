"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Activity, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  CopyButton,
  NumberStepper,
  SegmentedControl,
  Stat,
  ToolEmpty,
  ToolField,
  ToolPane,
  ToolShell,
  useCopyShortcut,
  usePersistedOptions,
} from "@/components/tools/workspace-ui";
import {
  calculateWalk,
  convertDistance,
  convertPace,
  convertWeight,
  DEFAULTS,
  formatWalkReport,
  type ActivityMode,
  type DistanceUnit,
  type InputMode,
  type WalkErrorCode,
  type WeightUnit,
} from "./walking-calories-calculator.logic";

const ERROR_ID = "tp-walking-error";

interface WalkOptions {
  activity: ActivityMode;
  mode: InputMode;
  weightUnit: WeightUnit;
  distanceUnit: DistanceUnit;
}

function parseValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export default function WalkingCaloriesCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();

  const { options, update, reset: resetOptions } = usePersistedOptions<WalkOptions>(
    "toolpika:walking-calories-calculator",
    {
      activity: DEFAULTS.activity,
      mode: DEFAULTS.mode,
      weightUnit: DEFAULTS.weightUnit,
      distanceUnit: DEFAULTS.distanceUnit,
    },
  );
  const { activity, mode, weightUnit, distanceUnit } = options;

  const [weight, setWeight] = useState("");
  const [distance, setDistance] = useState("");
  const [pace, setPace] = useState("");
  const [minutes, setMinutes] = useState("");

  const parsedWeight = parseValue(weight);
  const parsedDistance = parseValue(distance);
  const parsedPace = parseValue(pace);
  const parsedMinutes = parseValue(minutes);

  const typedInvalid = [weight, distance, pace, minutes].some(
    (raw) => raw.trim() !== "" && parseValue(raw) === null,
  );
  const canCalculate =
    parsedWeight !== null && parsedPace !== null &&
    (mode === "distance" ? parsedDistance !== null : parsedMinutes !== null);

  const result = useMemo(
    () =>
      canCalculate
        ? calculateWalk({
            activity,
            mode,
            weightUnit,
            weight: parsedWeight as number,
            distanceUnit,
            distance: parsedDistance ?? 0,
            pace: parsedPace as number,
            minutes: parsedMinutes ?? 0,
          })
        : null,
    [canCalculate, activity, mode, weightUnit, parsedWeight, distanceUnit, parsedDistance, parsedPace, parsedMinutes],
  );

  const errorCode: WalkErrorCode | undefined = result?.error?.code;
  const errorText = typedInvalid || errorCode === "INVALID_NUMBER"
    ? `${tw("walking-calories-calculator.errorInvalid")} ${tw("walking-calories-calculator.fixInvalid")}`
    : errorCode === "OUT_OF_RANGE"
      ? `${tw("walking-calories-calculator.errorRange")} ${tw("walking-calories-calculator.fixRange")}`
      : "";
  const describedBy = errorText ? ERROR_ID : undefined;
  const ready = canCalculate && !!result && !result.error && !typedInvalid;

  const formatter = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
    [locale],
  );
  const whole = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }),
    [locale],
  );

  const weightUnitOptions = useMemo<{ value: WeightUnit; label: string }[]>(() => [
    { value: "kg", label: tw("walking-calories-calculator.kg") },
    { value: "lb", label: tw("walking-calories-calculator.lb") },
  ], [tw]);
  const distanceUnitOptions = useMemo<{ value: DistanceUnit; label: string }[]>(() => [
    { value: "km", label: tw("walking-calories-calculator.unitKm") },
    { value: "mi", label: tw("walking-calories-calculator.unitMi") },
  ], [tw]);
  const activityOptions = useMemo<{ value: ActivityMode; label: string }[]>(() => [
    { value: "walk", label: tw("walking-calories-calculator.activityWalk") },
    { value: "run", label: tw("walking-calories-calculator.activityRun") },
  ], [tw]);
  const modeOptions = useMemo<{ value: InputMode; label: string }[]>(() => [
    { value: "distance", label: tw("walking-calories-calculator.modeDistance") },
    { value: "duration", label: tw("walking-calories-calculator.modeDuration") },
  ], [tw]);

  const reportText = useMemo(() => {
    if (!ready || !result || parsedWeight === null || parsedPace === null) return "";
    return formatWalkReport(result, {
      activity,
      mode,
      weightUnit,
      weight: parsedWeight,
      distanceUnit,
      distance: parsedDistance ?? 0,
      pace: parsedPace,
      minutes: parsedMinutes ?? 0,
    }, {
      title: tw("walking-calories-calculator.reportTitle"),
      weight: tw("walking-calories-calculator.reportWeight"),
      activity: tw("walking-calories-calculator.reportActivity"),
      duration: tw("walking-calories-calculator.reportDuration"),
      distance: tw("walking-calories-calculator.reportDistance"),
      pace: tw("walking-calories-calculator.reportPace"),
      speed: tw("walking-calories-calculator.reportSpeed"),
      met: tw("walking-calories-calculator.reportMet"),
      burn: tw("walking-calories-calculator.reportBurn"),
      note: tw("walking-calories-calculator.note"),
      unitKg: tw("walking-calories-calculator.kg"),
      unitLb: tw("walking-calories-calculator.lb"),
      unitKm: tw("walking-calories-calculator.unitKm"),
      unitMi: tw("walking-calories-calculator.unitMi"),
      unitMin: tw("walking-calories-calculator.unitMin"),
      unitKcal: tw("walking-calories-calculator.unitKcal"),
      unitMet: tw("walking-calories-calculator.unitMet"),
      unitSpeed: tw("walking-calories-calculator.unitSpeed"),
      walk: tw("walking-calories-calculator.activityWalk"),
      run: tw("walking-calories-calculator.activityRun"),
    });
  }, [ready, result, activity, mode, weightUnit, parsedWeight, distanceUnit, parsedDistance, parsedPace, parsedMinutes, tw]);

  const handleCopyShortcut = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopyShortcut);

  const handleSample = () => {
    update({
      activity: DEFAULTS.activity,
      mode: DEFAULTS.mode,
      weightUnit: DEFAULTS.weightUnit,
      distanceUnit: DEFAULTS.distanceUnit,
    });
    setWeight(String(DEFAULTS.weightKg));
    setDistance(String(DEFAULTS.distanceKm));
    setPace(String(DEFAULTS.paceKm));
    setMinutes(String(DEFAULTS.minutes));
  };

  const handleReset = () => {
    resetOptions();
    setWeight("");
    setDistance("");
    setPace("");
    setMinutes("");
  };

  const handleWeightUnit = (next: WeightUnit) => {
    const parsed = parseValue(weight);
    if (parsed !== null && parsed > 0) {
      setWeight(String(weightUnit === next
        ? parsed
        : Math.round(convertWeight(parsed, weightUnit, next))));
    }
    update({ weightUnit: next });
  };

  const handleDistanceUnit = (next: DistanceUnit) => {
    const parsedDistanceValue = parseValue(distance);
    const parsedPaceValue = parseValue(pace);
    if (distanceUnit !== next) {
      if (parsedDistanceValue !== null) {
        setDistance(String(Math.round(convertDistance(parsedDistanceValue, distanceUnit, next) * 10) / 10));
      }
      if (parsedPaceValue !== null) {
        setPace(String(Math.round(convertPace(parsedPaceValue, distanceUnit, next) * 10) / 10));
      }
    }
    update({ distanceUnit: next });
  };

  const weightLabel = weightUnit === "kg"
    ? tw("walking-calories-calculator.weightKgLabel")
    : tw("walking-calories-calculator.weightLbLabel");
  const distanceLabel = distanceUnit === "km"
    ? tw("walking-calories-calculator.distanceKmLabel")
    : tw("walking-calories-calculator.distanceMiLabel");
  const paceLabel = distanceUnit === "km"
    ? tw("walking-calories-calculator.paceKmLabel")
    : tw("walking-calories-calculator.paceMiLabel");
  return (
    <ProtoCalculatorCard
      slug="walking-calories-calculator"
      title={tw("walking-calories-calculator.title")}
      icon="Footprints"
      sampleLabel={tw("walking-calories-calculator.trySample")}
      resetLabel={tw("walking-calories-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      unitSwitch={{
        metricLabel: tw("walking-calories-calculator.kg"),
        imperialLabel: tw("walking-calories-calculator.lb"),
        value: weightUnit === "kg" ? "metric" : "imperial",
        onChange: (next) => handleWeightUnit(next === "imperial" ? "lb" : "kg"),
      }}
      tabs={activityOptions}
      tabValue={activity}
      onTabChange={(next) => update({ activity: next as ActivityMode })}
      fields={[
        { id: "tp-walk-weight", label: weightLabel, value: weight, onChange: setWeight, suffix: weightUnit },
        ...(mode === "distance"
          ? [{ id: "tp-walk-distance", label: distanceLabel, value: distance, onChange: setDistance, suffix: distanceUnit }]
          : [{ id: "tp-walk-minutes", label: tw("walking-calories-calculator.durationLabel"), value: minutes, onChange: setMinutes, suffix: tw("walking-calories-calculator.unitMin") }]),
        { id: "tp-walk-pace", label: paceLabel, value: pace, onChange: setPace, suffix: `${tw("walking-calories-calculator.unitMin")}/${distanceUnit}` },
      ]}
      extraInputs={
        <div className="tp-pc-tabs" role="tablist" aria-label={tw("walking-calories-calculator.modeLabel")}>
          {modeOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={mode === option.value}
              className={mode === option.value ? "is-on" : ""}
              onClick={() => update({ mode: option.value })}
            >
              {option.label}
            </button>
          ))}
          {distanceUnitOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={distanceUnit === option.value}
              className={distanceUnit === option.value ? "is-on" : ""}
              onClick={() => handleDistanceUnit(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      }
      resultEyebrow={tw("walking-calories-calculator.kcalLabel")}
      resultPill={activityOptions.find((option) => option.value === activity)?.label ?? ""}
      hero={ready && result ? whole.format(result.kcal) : ""}
      heroUnit={tw("walking-calories-calculator.unitKcal")}
      stats={[
        { label: tw("walking-calories-calculator.statTime"), value: ready && result ? `${whole.format(result.minutes)} min` : "" },
        { label: tw("walking-calories-calculator.statDistance"), value: ready && result ? `${formatter.format(result.distanceKm)} km` : "" },
        { label: tw("walking-calories-calculator.statMet"), value: ready && result ? formatter.format(result.met) : "" },
      ]}
      formula={ready && result ? `${weight} x ${formatter.format(result.distanceKm)} x ${formatter.format(result.met)} = ${whole.format(result.kcal)}` : tw("walking-calories-calculator.note")}
      note={tw("walking-calories-calculator.note")}
      error={errorText}
    />
  );
}
