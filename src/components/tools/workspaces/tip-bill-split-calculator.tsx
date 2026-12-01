"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Calculator } from "lucide-react";
import {
  CopyButton,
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
import {
  calculateSplit,
  DEFAULTS,
  MAX_PEOPLE,
  type SplitInput,
} from "./tip-bill-split-calculator.logic";

const ERROR_ID = "tp-tip-split-error";
const RESULT_ERROR_ID = "tp-tip-split-result-error";
const CUSTOM = "custom";

function parseValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export default function TipBillSplitCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();
  const [bill, setBill] = useState("");
  const [preset, setPreset] = useState("18");
  const [customTip, setCustomTip] = useState("");
  const [split, setSplit] = useState("");
  const [taxRate, setTaxRate] = useState("");
  const [includeTax, setIncludeTax] = useState(false);
  const [roundPerPerson, setRoundPerPerson] = useState(false);
  const { copy, reset } = useCopyFeedback();

  const tipOptions = useMemo(
    () => [
      { value: "0", label: tw("tip-bill-split-calculator.tip0") },
      { value: "15", label: tw("tip-bill-split-calculator.tip15") },
      { value: "18", label: tw("tip-bill-split-calculator.tip18") },
      { value: "20", label: tw("tip-bill-split-calculator.tip20") },
      { value: CUSTOM, label: tw("tip-bill-split-calculator.tipCustom") },
    ],
    [tw],
  );

  const money = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [locale],
  );
  const percent = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }),
    [locale],
  );

  const parsedBill = parseValue(bill);
  const parsedSplit = parseValue(split);
  const parsedTip = preset === CUSTOM ? parseValue(customTip) : Number(preset);
  const parsedTax = parseValue(taxRate);

  const invalidBill = bill.trim().length > 0 && parsedBill === null;
  const invalidTip =
    preset === CUSTOM && customTip.trim().length > 0 && parsedTip === null;
  const invalidSplit = split.trim().length > 0 && parsedSplit === null;
  const invalidTax =
    includeTax && taxRate.trim().length > 0 && parsedTax === null;
  const invalid = invalidBill || invalidTip || invalidSplit || invalidTax;

  const allFilled =
    bill.trim().length > 0 &&
    split.trim().length > 0 &&
    (preset !== CUSTOM || customTip.trim().length > 0) &&
    (!includeTax || taxRate.trim().length > 0);

  const result = useMemo(() => {
    if (
      parsedBill === null ||
      parsedTip === null ||
      parsedSplit === null ||
      (includeTax && parsedTax === null)
    ) {
      return null;
    }
    const input: SplitInput = {
      bill: parsedBill,
      tipPercent: parsedTip,
      taxPercent: includeTax ? (parsedTax ?? 0) : 0,
      includeTax,
      splitCount: parsedSplit,
      roundPerPerson,
    };
    return calculateSplit(input);
  }, [parsedBill, parsedTip, parsedSplit, parsedTax, includeTax, roundPerPerson]);

  const errorText = invalid
    ? `${tw("tip-bill-split-calculator.errorInvalid")} ${tw("tip-bill-split-calculator.fixInvalid")}`
    : result?.error
      ? `${tw("tip-bill-split-calculator.errorRange")} ${tw("tip-bill-split-calculator.fixRange")}`
      : "";
  const describedBy = errorText ? ERROR_ID : undefined;

  const reportText = useMemo(() => {
    if (!result || result.error || !allFilled || errorText) return "";
    const tipLabel =
      preset === CUSTOM
        ? `${tw("tip-bill-split-calculator.tipLabel")} (${percent.format(parsedTip ?? 0)}%)`
        : `${tw("tip-bill-split-calculator.tipLabel")} (${preset}%)`;
    return [
      tw("tip-bill-split-calculator.copyTitle"),
      `${tw("tip-bill-split-calculator.billLabel")}: ${money.format(result.bill)}`,
      `${tw("tip-bill-split-calculator.taxLabel")}: ${money.format(result.tax)}`,
      `${tipLabel}: ${money.format(result.tip)}`,
      `${tw("tip-bill-split-calculator.totalLabel")}: ${money.format(result.total)}`,
      `${tw("tip-bill-split-calculator.splitLabel")}: ${result.splitCount}`,
      `${tw("tip-bill-split-calculator.perPersonLabel")}: ${money.format(result.perPerson)}`,
    ].join("\n");
  }, [result, allFilled, errorText, preset, parsedTip, percent, money, tw]);

  const handleCopy = useCallback(() => {
    if (reportText) void copy(reportText);
  }, [copy, reportText]);
  useCopyShortcut(handleCopy);

  const handleSample = useCallback(() => {
    setBill(String(DEFAULTS.bill));
    setPreset("18");
    setCustomTip("");
    setSplit(String(DEFAULTS.splitCount));
    setTaxRate(String(DEFAULTS.taxPercent));
    setIncludeTax(DEFAULTS.includeTax);
    setRoundPerPerson(DEFAULTS.roundPerPerson);
    reset();
  }, [reset]);

  const handleReset = useCallback(() => {
    setBill("");
    setPreset("18");
    setCustomTip("");
    setSplit("");
    setTaxRate("");
    setIncludeTax(false);
    setRoundPerPerson(false);
    reset();
  }, [reset]);
  return (
    <ProtoCalculatorCard
      slug="tip-bill-split-calculator"
      title={tw("tip-bill-split-calculator.title")}
      icon="Receipt"
      sampleLabel={tw("tip-bill-split-calculator.trySample")}
      resetLabel={tw("tip-bill-split-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      tabs={tipOptions}
      tabValue={preset}
      onTabChange={(next) => {
        setPreset(next);
        if (next !== CUSTOM) setCustomTip("");
        reset();
      }}
      roundPill={{ label: tw("tip-bill-split-calculator.roundToggleLabel"), pressed: roundPerPerson, onChange: () => setRoundPerPerson(!roundPerPerson) }}
      extraInputs={
        <button
          type="button"
          className="tp-pc-round"
          aria-pressed={includeTax}
          onClick={() => { setIncludeTax(!includeTax); reset(); }}
        >
          <span className="tp-pc-dot" aria-hidden="true" />
          {tw("tip-bill-split-calculator.taxToggleLabel")}
        </button>
      }
      fields={[
        { id: "tp-tip-bill", label: tw("tip-bill-split-calculator.billLabel"), value: bill, onChange: setBill },
        ...(preset === CUSTOM ? [{ id: "tp-tip-custom", label: tw("tip-bill-split-calculator.customTipLabel"), value: customTip, onChange: setCustomTip, suffix: "%" }] : []),
        { id: "tp-tip-split", label: tw("tip-bill-split-calculator.splitLabel"), value: split, onChange: setSplit },
        ...(includeTax ? [{ id: "tp-tip-tax", label: tw("tip-bill-split-calculator.taxRateLabel"), value: taxRate, onChange: setTaxRate, suffix: "%" }] : []),
      ]}
      resultEyebrow={tw("tip-bill-split-calculator.perPersonLabel")}
      resultPill={`${split || 0} people`}
      hero={result && !result.error && !errorText ? money.format(result.perPerson) : ""}
      stats={[
        { label: tw("tip-bill-split-calculator.tipLabel"), value: result && !result.error ? money.format(result.tip) : "" },
        { label: tw("tip-bill-split-calculator.totalLabel"), value: result && !result.error ? money.format(result.total) : "" },
        { label: tw("tip-bill-split-calculator.taxLabel"), value: result && !result.error ? money.format(result.tax) : "" },
      ]}
      formula={result && !result.error ? `${money.format(result.bill)} x ${percent.format(parsedTip ?? 0)}% / ${result.splitCount} = ${money.format(result.perPerson)}` : tw("tip-bill-split-calculator.copyTitle")}
      note={result?.rounded ? tw("tip-bill-split-calculator.roundedNote") : undefined}
      error={errorText}
    />
  );
}
