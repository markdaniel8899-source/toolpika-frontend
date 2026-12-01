"use client";

import { ProtoCalculatorCard, ProtoSelect } from "@/components/tools/proto-calculator-card";
import { CALCULATOR_DRAWERS } from "@/lib/tools/calculator-chrome";

import { ToolTrustBadges } from "@/components/tools/tool-trust-badges";
import { CalculatorDetailDrawer } from "@/components/tools/calculator-detail-drawer";
import { WishlistButton } from "@/components/tools/wishlist-button";
import { useCallback, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ToolIcon } from "@/components/tools/tool-icon";
import { ThemedSelect } from "@/components/ui/themed-select";
import {
  CheckboxRow,
  CopyButton,
  DownloadButton,
  FieldHint,
  ToolFormulaNote,
  HeroValue,
  NumberStepper,
  SegmentedControl,
  ToolBadge,
  ToolEmpty,
  ToolField,
  selectClassName,
  useCopyShortcut,
  usePersistedOptions,
} from "@/components/tools/workspace-ui";
import {
  calculateGpa,
  GRADE_POINTS,
  GRADES,
  MAX_CREDITS_PER_COURSE,
  WEIGHTS,
  type CourseRow,
  type GpaErrorCode,
  type GpaScale,
  type Grade,
  type CourseWeight,
} from "./gpa-calculator.logic";

const ERROR_ID = "tp-gpa-error";

const WEIGHT_LABEL_KEYS: Record<CourseWeight, string> = {
  standard: "gpa-calculator.weightStandard",
  honors: "gpa-calculator.weightHonors",
  ap: "gpa-calculator.weightAp",
};

type ScaleChoice = "4" | "5" | "6" | "10";

interface GpaOptions {
  scale: GpaScale;
  weighted: boolean;
}

function blankRow(id: string): CourseRow {
  return { id, name: "", credits: "", grade: "A", weight: "standard" };
}

export default function GpaCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();
  const counter = useRef(0);

  const [rows, setRows] = useState<CourseRow[]>(() => [blankRow("row-initial")]);
  const [priorGpa, setPriorGpa] = useState("");
  const [priorCredits, setPriorCredits] = useState("");
  const { options, update, reset: resetOptions } = usePersistedOptions<GpaOptions>(
    "toolpika:gpa-calculator",
    { scale: 4, weighted: false },
  );

  const calculation = useMemo(
    () => calculateGpa({
      courses: rows,
      priorGpa,
      priorCredits,
      weighted: options.weighted,
      scale: options.scale,
    }),
    [rows, priorGpa, priorCredits, options],
  );

  const errorText = (() => {
    const code: GpaErrorCode | undefined = calculation.error?.code;
    switch (code) {
      case "NO_COURSES":
        return `${tw("gpa-calculator.errorNoCourses")} ${tw("gpa-calculator.fixNoCourses")}`;
      case "EMPTY_CREDITS":
        return `${tw("gpa-calculator.errorEmptyCredits")} ${tw("gpa-calculator.fixCredits")}`;
      case "INVALID_CREDITS":
        return `${tw("gpa-calculator.errorInvalidCredits")} ${tw("gpa-calculator.fixCredits")}`;
      case "CREDITS_OUT_OF_RANGE":
        return `${tw("gpa-calculator.errorCreditsRange", { max: MAX_CREDITS_PER_COURSE })} ${tw("gpa-calculator.fixCredits")}`;
      case "INVALID_GRADE":
        return `${tw("gpa-calculator.errorGrade")} ${tw("gpa-calculator.fixGrade")}`;
      case "INVALID_PRIOR_GPA":
        return `${tw("gpa-calculator.errorPriorGpaScale", { max: options.scale })} ${tw("gpa-calculator.fixPrior")}`;
      case "INVALID_PRIOR_CREDITS":
        return `${tw("gpa-calculator.errorPriorCredits")} ${tw("gpa-calculator.fixPrior")}`;
      case "PRIOR_PAIR_INCOMPLETE":
        return `${tw("gpa-calculator.errorPriorPair")} ${tw("gpa-calculator.fixPrior")}`;
      default:
        return "";
    }
  })();

  const describedBy = errorText ? ERROR_ID : undefined;
  const ready = !errorText && calculation.semesterGpa !== null;

  const nf = useMemo(
    () => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [locale],
  );
  const scaleLabel = tw("gpa-calculator.scaleLabel", { max: options.scale });

  const reportText = useMemo(() => {
    if (!ready) return "";
    return [
      tw("gpa-calculator.reportTitle"),
      `${tw("gpa-calculator.semesterLabel")}: ${nf.format(calculation.semesterGpa ?? 0)}`,
      `${tw("gpa-calculator.cumulativeLabel")}: ${nf.format(calculation.cumulativeGpa ?? 0)}`,
      `${tw("gpa-calculator.creditsLabel")}: ${calculation.totalCredits}`,
      `${tw("gpa-calculator.pointsLabel")}: ${nf.format(calculation.qualityPoints)}`,
      scaleLabel,
      options.weighted ? tw("gpa-calculator.weightedOn") : tw("gpa-calculator.weightedOff"),
    ].join("\n");
  }, [ready, calculation, nf, options.weighted, scaleLabel, tw]);

  const handleCopyShortcut = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopyShortcut);

  const updateRow = (id: string, patch: Partial<CourseRow>) => {
    setRows((previous) => previous.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const addRow = () => {
    counter.current += 1;
    setRows((previous) => [...previous, blankRow(`new-${counter.current}`)]);
  };

  const removeRow = (id: string) => {
    setRows((previous) => previous.filter((row) => row.id !== id));
  };

  const handleSample = () => {
    setRows([
      { id: "sample-1", name: "Algebra", credits: "4", grade: "A", weight: "standard" },
      { id: "sample-2", name: "Biology", credits: "3", grade: "B+", weight: "honors" },
      { id: "sample-3", name: "History", credits: "3", grade: "A-", weight: "standard" },
      { id: "sample-4", name: "Physics", credits: "4", grade: "B", weight: "ap" },
    ]);
    setPriorGpa("3.4");
    setPriorCredits("32");
    update({ scale: 4, weighted: false });
  };

  const handleReset = () => {
    counter.current += 1;
    setRows([blankRow(`new-${counter.current}`)]);
    setPriorGpa("");
    setPriorCredits("");
    resetOptions();
  };

  const stepperProps = {
    min: 0,
    step: 1,
    inputMode: "decimal" as const,
    increaseLabel: t("stepUp"),
    decreaseLabel: t("stepDown"),
    describedBy,
  };

  const scaleOptions: { value: ScaleChoice; label: string }[] = [
    { value: "4", label: tw("gpa-calculator.scaleLabel", { max: 4 }) },
    { value: "5", label: tw("gpa-calculator.scaleLabel", { max: 5 }) },
    { value: "6", label: tw("gpa-calculator.scaleLabel", { max: 6 }) },
    { value: "10", label: tw("gpa-calculator.scaleLabel", { max: 10 }) },
  ];
  return (
    <ProtoCalculatorCard
      slug="gpa-calculator"
      title={tw("gpa-calculator.title")}
      icon="GraduationCap"
      sampleLabel={tw("gpa-calculator.trySample")}
      resetLabel={tw("gpa-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      tabs={scaleOptions}
      tabValue={String(options.scale)}
      onTabChange={(next) => update({ scale: Number(next) as GpaScale })}
      fields={[
        { id: "tp-gpa-credits-0", label: tw("gpa-calculator.creditsLabel"), value: rows[0]?.credits ?? "", onChange: (value) => rows[0] && updateRow(rows[0].id, { credits: value }) },
        {
          id: "tp-gpa-grade-0",
          label: tw("gpa-calculator.gradeLabel"),
          value: rows[0]?.grade ?? "",
          onChange: (value) => rows[0] && updateRow(rows[0].id, { grade: value as Grade }),
          options: GRADES.map((grade) => ({ value: grade, label: grade })),
          inputMode: "text",
        },
      ]}
      extraInputs={
        <>
          {rows.slice(1).map((row, index) => (
            <div className="tp-pc-row" key={row.id}>
              <div className="tp-pc-field"><label>{tw("gpa-calculator.courseLabel", { index: index + 2 })}</label><input value={row.name} onChange={(event) => updateRow(row.id, { name: event.target.value })} /></div>
              <div className="tp-pc-field"><label>{tw("gpa-calculator.creditsLabel")}</label><input value={row.credits} onChange={(event) => updateRow(row.id, { credits: event.target.value })} inputMode="decimal" /></div>
              <div className="tp-pc-field">
                <label>{tw("gpa-calculator.gradeLabel")}</label>
                <ProtoSelect
                  value={row.grade}
                  options={GRADES.map((grade) => ({ value: grade, label: grade }))}
                  onChange={(value) => updateRow(row.id, { grade: value as Grade })}
                />
              </div>
            </div>
          ))}
          <button type="button" className="tp-pc-detail" onClick={addRow}>{tw("gpa-calculator.addCourse")}</button>
          <div className="tp-pc-row-list">
            <span className="tp-pc-row-label">{tw("gpa-calculator.priorGpaLabel")}</span>
            <span className="tp-pc-row-input"><input aria-label={tw("gpa-calculator.priorGpaLabel")} value={priorGpa} onChange={(event) => setPriorGpa(event.target.value)} inputMode="decimal" placeholder="0.0" /></span>
            <span className="tp-pc-row-label">{tw("gpa-calculator.priorCreditsLabel")}</span>
            <span className="tp-pc-row-input"><input aria-label={tw("gpa-calculator.priorCreditsLabel")} value={priorCredits} onChange={(event) => setPriorCredits(event.target.value)} inputMode="numeric" placeholder="0" /></span>
          </div>
        </>
      }
      resultEyebrow={tw("gpa-calculator.semesterLabel")}
      resultPill={options.weighted ? tw("gpa-calculator.weightedOn") : tw("gpa-calculator.weightedOff")}
      hero={ready ? nf.format(calculation.semesterGpa ?? 0) : ""}
      stats={[
        { label: tw("gpa-calculator.cumulativeLabel"), value: ready ? nf.format(calculation.cumulativeGpa ?? 0) : "" },
        { label: tw("gpa-calculator.creditsLabel"), value: String(calculation.totalCredits) },
        { label: tw("gpa-calculator.pointsLabel"), value: nf.format(calculation.qualityPoints) },
      ]}
      formula={tw("gpa-calculator.formula")}
      error={errorText}
      drawer={
        ready
          ? {
              buttonLabel: "View course breakdown",
              ...CALCULATOR_DRAWERS["gpa-calculator"],
              rows: [
                ["Course", "Credits", "Grade", "Points"],
                ...rows.map((row) => [row.name || "-", row.credits, row.grade, String((GRADE_POINTS[row.grade as keyof typeof GRADE_POINTS] ?? 0) * Number(row.credits || 0))]),
              ],
            }
          : undefined
      }
    />
  );
}
