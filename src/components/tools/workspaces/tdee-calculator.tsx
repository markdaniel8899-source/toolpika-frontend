"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Activity } from "lucide-react";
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
import { ThemedSelect } from "@/components/ui/themed-select";
import {
  ACTIVITY_LEVELS,
  calculateTdee,
  DEFAULTS,
  formatTdeeReport,
  type ActivityLevel,
  type Profile,
  type TdeeError,
} from "./tdee-calculator.logic";

const ERROR_ID = "tp-tdee-error";

// A neutral worked example, never a recommended intake.
const INITIAL = { age: 30, height: 175, weight: 75, profile: "male" as Profile, activity: "moderate" as ActivityLevel };

function parseValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export default function TdeeCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();
  const { options, update, reset: resetOptions } = usePersistedOptions<{
    profile: Profile;
    activity: ActivityLevel;
  }>("toolpika:tdee-calculator", {
    profile: DEFAULTS.profile,
    activity: DEFAULTS.activity,
  });
  const profile = options.profile;
  const activity = options.activity;

  const [age, setAge] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");

  const parsedAge = parseValue(age);
  const parsedHeight = parseValue(height);
  const parsedWeight = parseValue(weight);
  const allFilled = age.trim().length > 0 && height.trim().length > 0 && weight.trim().length > 0;
  const invalid = [age, height, weight].some(
    (value) => value.trim().length > 0 && parseValue(value) === null,
  );

  const calculation = useMemo(
    () =>
      parsedAge !== null && parsedHeight !== null && parsedWeight !== null
        ? calculateTdee({
            age: parsedAge,
            height: parsedHeight,
            weight: parsedWeight,
            profile,
            activity,
          })
        : null,
    [parsedAge, parsedHeight, parsedWeight, profile, activity],
  );

  const errorCode: TdeeError | undefined = calculation?.error;
  const errorText = invalid
    ? `${tw("tdee-calculator.errorInvalid")} ${tw("tdee-calculator.fixInvalid")}`
    : errorCode === "OUT_OF_RANGE"
      ? `${tw("tdee-calculator.errorRange")} ${tw("tdee-calculator.fixRange")}`
      : errorCode === "INVALID_NUMBER"
        ? `${tw("tdee-calculator.errorInvalid")} ${tw("tdee-calculator.fixInvalid")}`
        : "";
  const ready = Boolean(allFilled && calculation && !calculation.error && !invalid);
  const describedBy = errorText ? ERROR_ID : undefined;

  const whole = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }),
    [locale],
  );
  const factorFormat = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }),
    [locale],
  );

  const profileLabel = useCallback(
    (value: Profile) =>
      value === "female"
        ? tw("tdee-calculator.profileFemale")
        : tw("tdee-calculator.profileMale"),
    [tw],
  );

  const activityLabel = useCallback(
    (value: ActivityLevel) => {
      switch (value) {
        case "sedentary":
          return tw("tdee-calculator.activitySedentary");
        case "light":
          return tw("tdee-calculator.activityLight");
        case "moderate":
          return tw("tdee-calculator.activityModerate");
        case "active":
          return tw("tdee-calculator.activityActive");
        case "veryActive":
          return tw("tdee-calculator.activityVeryActive");
      }
    },
    [tw],
  );

  const activityOptions = useMemo(
    () =>
      ACTIVITY_LEVELS.map((level) => ({
        value: level,
        label: activityLabel(level),
      })),
    [activityLabel],
  );

  const reportText = useMemo(() => {
    if (!ready || !calculation) return "";
    const report = formatTdeeReport(calculation, {
      title: tw("tdee-calculator.reportTitle"),
      bmr: tw("tdee-calculator.bmrLabel"),
      factor: tw("tdee-calculator.factorLabel"),
      tdee: tw("tdee-calculator.tdeeLabel"),
      maintenance: tw("tdee-calculator.maintenanceLabel"),
      cut: tw("tdee-calculator.cutLabel"),
      gain: tw("tdee-calculator.gainLabel"),
      formula: tw("tdee-calculator.formulaTitle"),
      unit: tw("tdee-calculator.unitKcal"),
      note: tw("tdee-calculator.referenceNote"),
    });
    return [
      `${tw("tdee-calculator.profileLabel")}: ${profileLabel(profile)}`,
      `${tw("tdee-calculator.activityLabel")}: ${activityLabel(activity)}`,
      report,
    ].join("\n");
  }, [ready, calculation, tw, profileLabel, activityLabel, profile, activity]);

  const handleCopyShortcut = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopyShortcut);

  const handleSample = () => {
    update({ profile: INITIAL.profile, activity: INITIAL.activity });
    setAge(String(INITIAL.age));
    setHeight(String(INITIAL.height));
    setWeight(String(INITIAL.weight));
  };

  const handleReset = () => {
    resetOptions();
    setAge("");
    setHeight("");
    setWeight("");
  };

  const [unitSystem, setUnitSystem] = useState<"metric" | "imperial">("metric");
  return (
    <ProtoCalculatorCard
      slug="tdee-calculator"
      title={tw("tdee-calculator.title")}
      icon="Calculator"
      sampleLabel={tw("tdee-calculator.trySample")}
      resetLabel={tw("tdee-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      unitSwitch={{
        metricLabel: tw("bmi-calculator.metric"),
        imperialLabel: tw("bmi-calculator.imperial"),
        value: unitSystem,
        onChange: (next) => {
          if (next === unitSystem) return;
          if (next === "imperial") {
            if (weight) setWeight(String(Math.round(Number(weight) * 2.20462)));
            if (height) setHeight(String(Math.round(Number(height) / 2.54)));
          } else {
            if (weight) setWeight(String(Math.round(Number(weight) / 2.20462)));
            if (height) setHeight(String(Math.round(Number(height) * 2.54)));
          }
          setUnitSystem(next as "metric" | "imperial");
        },
      }}
      tabs={[
        { value: "male", label: tw("tdee-calculator.profileMale") },
        { value: "female", label: tw("tdee-calculator.profileFemale") },
      ]}
      tabValue={profile}
      onTabChange={(next) => update({ profile: next as Profile })}
      fields={[
        { id: "tp-tdee-weight", label: tw("tdee-calculator.weightLabel"), value: weight, onChange: setWeight, suffix: unitSystem === "metric" ? "kg" : "lb" },
        { id: "tp-tdee-height", label: tw("tdee-calculator.heightLabel"), value: height, onChange: setHeight, suffix: unitSystem === "metric" ? "cm" : "in" },
        { id: "tp-tdee-age", label: tw("tdee-calculator.ageLabel"), value: age, onChange: setAge, suffix: "yr" },
        { id: "tp-tdee-activity", label: tw("tdee-calculator.activityLabel"), value: activityLabel(activity), onChange: (value) => {
          const match = activityOptions.find((option) => option.label === value);
          if (match) update({ activity: match.value });
        } },
      ]}
      resultEyebrow={tw("tdee-calculator.tdeeLabel")}
      resultPill={tw("tdee-calculator.referenceNote")}
      hero={ready && calculation ? whole.format(calculation.tdee) : ""}
      heroUnit={tw("tdee-calculator.unitKcal")}
      stats={[
        { label: tw("tdee-calculator.bmrLabel"), value: ready && calculation ? whole.format(calculation.bmr) : "" },
        { label: tw("tdee-calculator.maintenanceLabel"), value: ready && calculation ? whole.format(calculation.maintenance) : "" },
        { label: tw("tdee-calculator.cutLabel"), value: ready && calculation ? whole.format(calculation.cut) : "" },
      ]}
      formula={ready && calculation ? calculation.bmrFormula : tw("tdee-calculator.formulaTitle")}
      error={errorText}
    />
  );
}
