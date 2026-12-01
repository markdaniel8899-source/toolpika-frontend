"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { PiggyBank as PiggyBankIcon } from "lucide-react";
import {
  CopyButton,
  HeroValue,
  NumberStepper,
  SegmentedControl,
  Stat,
  ToolEmpty,
  ToolField,
  ToolPane,
  ToolShell,
  useCopyShortcut,
} from "@/components/tools/workspace-ui";
import {
  calculateSavingsGoal,
  COMPOUNDING_FREQUENCIES,
  DEFAULTS,
  formatSavingsPlan,
  type CompoundingFrequency,
} from "./savings-goal-calculator.logic";

const ERROR_ID = "savings-goal-calculator-error";
type SaveFrequency = "daily" | "weekly" | "monthly";

/** Turn a daily, weekly or monthly habit into one monthly deposit figure. */
function monthlyAmount(amount: number, frequency: SaveFrequency): number {
  if (frequency === "daily") return (amount * 365) / 12;
  if (frequency === "weekly") return (amount * 52) / 12;
  return amount;
}

export default function SavingsGoalCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();

  const [goal, setGoal] = useState("");
  const [startingSavings, setStartingSavings] = useState("");
  const [contribution, setContribution] = useState("");
  const [annualRate, setAnnualRate] = useState("");
  const [frequency, setFrequency] = useState<SaveFrequency>("monthly");
  const [compounding, setCompounding] = useState<CompoundingFrequency>("monthly");

  const parsedContribution = Number(contribution) || 0;
  const monthlyContribution = monthlyAmount(parsedContribution, frequency);

  const input = useMemo(
    () => ({
      goal,
      startingSavings,
      monthlyContribution: String(monthlyContribution),
      annualRate,
      frequency: compounding,
    }),
    [goal, startingSavings, monthlyContribution, annualRate, compounding],
  );

  const calculation = useMemo(() => calculateSavingsGoal(input), [input]);
  const plan = calculation.value;
  const error = calculation.error;

  const money = useMemo(
    () => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [locale],
  );
  const whole = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }),
    [locale],
  );

  const compoundingOptions = useMemo(
    () => COMPOUNDING_FREQUENCIES.map((value) => ({
      value,
      label: tw(`savings-goal-calculator.frequency${value.charAt(0).toUpperCase()}${value.slice(1)}`),
    })),
    [tw],
  );
  const compoundingLabel = compoundingOptions.find((option) => option.value === compounding)?.label ?? "";
  const frequencyLabel = frequency === "daily"
    ? tw("savings-goal-calculator.saveDaily")
    : frequency === "weekly"
      ? tw("savings-goal-calculator.saveWeekly")
      : tw("savings-goal-calculator.saveMonthly");

  const errorText = useMemo(() => {
    const code = error?.code;
    if (code === "MISSING_GOAL" || code === "MISSING_STARTING" ||
        code === "MISSING_CONTRIBUTION" || code === "MISSING_RATE") {
      return `${tw("savings-goal-calculator.errorMissing")} ${tw("savings-goal-calculator.fixMissing")}`;
    }
    if (code === "INVALID_NUMBER") {
      return `${tw("savings-goal-calculator.errorInvalid")} ${tw("savings-goal-calculator.fixInvalid")}`;
    }
    if (code === "NEGATIVE_VALUE") {
      return `${tw("savings-goal-calculator.errorNegative")} ${tw("savings-goal-calculator.fixNegative")}`;
    }
    if (code === "ZERO_GOAL") {
      return `${tw("savings-goal-calculator.errorZero")} ${tw("savings-goal-calculator.fixZero")}`;
    }
    if (code === "NO_GROWTH") {
      return `${tw("savings-goal-calculator.errorNoGrowth")} ${tw("savings-goal-calculator.fixNoGrowth")}`;
    }
    if (code === "UNREACHABLE") {
      const suggestion = error?.suggestedContribution ?? 0;
      const monthlySuggestion = suggestion * (frequency === "daily" ? 12 / 365 : frequency === "weekly" ? 12 / 52 : 1);
      return `${tw("savings-goal-calculator.errorUnreachable")} ${tw("savings-goal-calculator.suggestPrefix")} ${money.format(monthlySuggestion)} ${tw("savings-goal-calculator.suggestSuffix")}`;
    }
    return "";
  }, [error, tw, money, frequency]);

  const describedBy = errorText ? ERROR_ID : undefined;
  const ready = Boolean(plan && !errorText);

  const timelineText = plan
    ? `${whole.format(plan.years)} ${tw("savings-goal-calculator.unitYears")}, ${whole.format(plan.remainingMonths)} ${tw("savings-goal-calculator.unitMonths")}`
    : "";

  const reportText = useMemo(() => {
    if (!ready || !plan) return "";
    return formatSavingsPlan(
      plan,
      { ...input, monthlyContribution: String(monthlyContribution) },
      {
        title: tw("savings-goal-calculator.reportTitle"),
        goal: tw("savings-goal-calculator.goalLabel"),
        starting: tw("savings-goal-calculator.startingLabel"),
        contribution: frequencyLabel,
        rate: tw("savings-goal-calculator.rateLabel"),
        frequency: tw("savings-goal-calculator.frequencyLabel"),
        months: tw("savings-goal-calculator.monthsLabel"),
        timeline: tw("savings-goal-calculator.timelineLabel"),
        totalContributed: tw("savings-goal-calculator.totalContributedLabel"),
        growth: tw("savings-goal-calculator.growthLabel"),
        finalBalance: tw("savings-goal-calculator.finalBalanceLabel"),
        yearsUnit: tw("savings-goal-calculator.unitYears"),
        monthsUnit: tw("savings-goal-calculator.unitMonths"),
        note: tw("savings-goal-calculator.reportNote"),
      },
      compoundingLabel,
      (value) => money.format(value),
    );
  }, [ready, plan, input, tw, compoundingLabel, money, frequencyLabel, monthlyContribution]);

  const handleCopy = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopy);

  const handleSample = () => {
    setGoal(DEFAULTS.goal);
    setStartingSavings(DEFAULTS.startingSavings);
    setContribution(DEFAULTS.monthlyContribution);
    setAnnualRate(DEFAULTS.annualRate);
    setFrequency("monthly");
    setCompounding(DEFAULTS.frequency);
  };
  const handleReset = () => {
    setGoal("");
    setStartingSavings("");
    setContribution("");
    setAnnualRate("");
    setFrequency("monthly");
    setCompounding("monthly");
  };

  const emptyTitle = errorText
    ? error?.code === "UNREACHABLE"
      ? tw("savings-goal-calculator.unreachableTitle")
      : tw("savings-goal-calculator.errorTitle")
    : tw("savings-goal-calculator.emptyTitle");
  const emptyHint = errorText
    ? error?.code === "UNREACHABLE" && error.shortfall !== undefined
      ? `${tw("savings-goal-calculator.shortfallLabel")}: ${money.format(error.shortfall)}`
      : tw("savings-goal-calculator.fixGeneric")
    : tw("savings-goal-calculator.emptyHint");
  return (
    <ProtoCalculatorCard
      slug="savings-goal-calculator"
      title={tw("savings-goal-calculator.title")}
      icon="PiggyBank"
      sampleLabel={tw("savings-goal-calculator.trySample")}
      resetLabel={tw("savings-goal-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      tabs={compoundingOptions}
      tabValue={compounding}
      onTabChange={(next) => setCompounding(next as CompoundingFrequency)}
      fields={[
        { id: "tp-save-goal", label: tw("savings-goal-calculator.goalLabel"), value: goal, onChange: setGoal },
        { id: "tp-save-start", label: tw("savings-goal-calculator.startingLabel"), value: startingSavings, onChange: setStartingSavings },
        { id: "tp-save-contribution", label: frequencyLabel, value: contribution, onChange: setContribution },
        { id: "tp-save-rate", label: tw("savings-goal-calculator.rateLabel"), value: annualRate, onChange: setAnnualRate, suffix: "%" },
      ]}
      extraInputs={
        <div className="tp-pc-tabs" role="tablist" aria-label={tw("savings-goal-calculator.saveFrequencyLabel")}>
          {(["daily", "weekly", "monthly"] as SaveFrequency[]).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={frequency === option}
              className={frequency === option ? "is-on" : ""}
              onClick={() => setFrequency(option)}
            >
              {option === "daily" ? tw("savings-goal-calculator.saveDaily") : option === "weekly" ? tw("savings-goal-calculator.saveWeekly") : tw("savings-goal-calculator.saveMonthly")}
            </button>
          ))}
        </div>
      }
      resultEyebrow={tw("savings-goal-calculator.monthsLabel")}
      resultPill={compoundingLabel}
      hero={ready && plan ? whole.format(plan.months) : ""}
      heroUnit={tw("savings-goal-calculator.unitMonths")}
      stats={[
        { label: tw("savings-goal-calculator.growthLabel"), value: ready && plan ? money.format(plan.growth) : "" },
        { label: tw("savings-goal-calculator.totalContributedLabel"), value: ready && plan ? money.format(plan.totalContributed) : "" },
        { label: tw("savings-goal-calculator.timelineLabel"), value: timelineText },
      ]}
      formula={ready && plan ? `${money.format(plan.finalBalance)} = ${money.format(plan.totalContributed)} + ${money.format(plan.growth)}` : tw("savings-goal-calculator.reportNote")}
      note={ready ? tw("savings-goal-calculator.reportNote") : emptyHint}
      error={errorText}
    />
  );
}
