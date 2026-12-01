"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Receipt } from "lucide-react";
import {
  CopyButton,
  CurrencyPicker,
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
  calculateTax,
  DEFAULT_CURRENCY,
  DEFAULT_TAX_INPUT,
  formatTaxReport,
  type CurrencyCode,
  type TaxErrorCode,
  type TaxMode,
} from "./sales-tax-calculator.logic";

const ERROR_ID = "tp-tax-error";
const CUSTOM = "custom";

function parseValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export default function SalesTaxCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();

  const [mode, setMode] = useState<TaxMode>(DEFAULT_TAX_INPUT.mode);
  const [amount, setAmount] = useState("");
  const [preset, setPreset] = useState(String(DEFAULT_TAX_INPUT.rate));
  const [customRate, setCustomRate] = useState("");
  const [quantity, setQuantity] = useState(String(DEFAULT_TAX_INPUT.quantity));
  const [currency, setCurrency] = useState<CurrencyCode>(DEFAULT_CURRENCY);

  const parsedAmount = parseValue(amount);
  const parsedRate = preset === CUSTOM ? parseValue(customRate) : Number(preset);
  const parsedQuantity = parseValue(quantity);

  const calculation = useMemo(
    () =>
      calculateTax({
        amount: parsedAmount ?? Number.NaN,
        rate: parsedRate ?? Number.NaN,
        quantity: parsedQuantity ?? Number.NaN,
        mode,
      }),
    [parsedAmount, parsedRate, parsedQuantity, mode],
  );
  const value = calculation.value;

  const errorCode: TaxErrorCode | undefined = calculation.error?.code;
  const errorText = !amount.trim()
    ? `${tw("sales-tax-calculator.errorMissing")} ${tw("sales-tax-calculator.fixMissing")}`
    : errorCode === "INVALID_AMOUNT"
      ? `${tw("sales-tax-calculator.errorInvalid")} ${tw("sales-tax-calculator.fixInvalid")}`
      : errorCode === "NEGATIVE_AMOUNT"
        ? `${tw("sales-tax-calculator.errorNegative")} ${tw("sales-tax-calculator.fixNegative")}`
        : errorCode === "INVALID_RATE"
          ? `${tw("sales-tax-calculator.errorRate")} ${tw("sales-tax-calculator.fixRate")}`
          : errorCode === "INVALID_QUANTITY"
            ? `${tw("sales-tax-calculator.errorQuantity")} ${tw("sales-tax-calculator.fixQuantity")}`
            : "";
  const ready = Boolean(value && !errorText);
  const describedBy = errorText ? ERROR_ID : undefined;

  const money = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [locale, currency],
  );
  const percent = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }),
    [locale],
  );

  const reportText = useMemo(() => {
    if (!ready || !value || parsedRate === null) return "";
    return formatTaxReport(
      { amount: parsedAmount ?? 0, rate: parsedRate, quantity: parsedQuantity ?? 0, mode },
      currency,
      {
        title: tw("sales-tax-calculator.reportTitle"),
        mode: tw("sales-tax-calculator.modeLabel"),
        modeAdd: tw("sales-tax-calculator.modeAdd"),
        modeExtract: tw("sales-tax-calculator.modeExtract"),
        amount: tw("sales-tax-calculator.amountLabel"),
        rate: tw("sales-tax-calculator.rateLabel"),
        quantity: tw("sales-tax-calculator.quantityLabel"),
        currency: tw("sales-tax-calculator.currencyLabel"),
        net: tw("sales-tax-calculator.netLabel"),
        tax: tw("sales-tax-calculator.taxLabel"),
        total: tw("sales-tax-calculator.totalLabel"),
        perUnit: tw("sales-tax-calculator.perUnitTitle"),
        perUnitNet: tw("sales-tax-calculator.perUnitNetLabel"),
        perUnitTax: tw("sales-tax-calculator.perUnitTaxLabel"),
        perUnitTotal: tw("sales-tax-calculator.perUnitTotalLabel"),
        note: tw("sales-tax-calculator.reportNote"),
      },
      {
        amount: money.format(parsedAmount ?? 0),
        rate: `${percent.format(parsedRate)}%`,
        net: money.format(value.net),
        tax: money.format(value.tax),
        total: money.format(value.total),
        perUnitNet: money.format(value.perUnitNet),
        perUnitTax: money.format(value.perUnitTax),
        perUnitTotal: money.format(value.perUnitTotal),
      },
    );
  }, [ready, value, parsedAmount, parsedRate, parsedQuantity, mode, currency, tw, money, percent]);

  const handleCopyShortcut = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopyShortcut);

  const handleSample = () => {
    setMode(DEFAULT_TAX_INPUT.mode);
    setAmount(String(DEFAULT_TAX_INPUT.amount));
    setPreset(String(DEFAULT_TAX_INPUT.rate));
    setCustomRate("");
    setQuantity(String(DEFAULT_TAX_INPUT.quantity));
    setCurrency(DEFAULT_CURRENCY);
  };

  const handleReset = () => {
    setMode(DEFAULT_TAX_INPUT.mode);
    setAmount("");
    setPreset(String(DEFAULT_TAX_INPUT.rate));
    setCustomRate("");
    setQuantity(String(DEFAULT_TAX_INPUT.quantity));
    setCurrency(DEFAULT_CURRENCY);
  };
  return (
    <ProtoCalculatorCard
      slug="sales-tax-calculator"
      title={tw("sales-tax-calculator.title")}
      icon="Receipt"
      sampleLabel={tw("sales-tax-calculator.trySample")}
      resetLabel={tw("sales-tax-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      tabs={[
        { value: "add", label: tw("sales-tax-calculator.modeAdd") },
        { value: "extract", label: tw("sales-tax-calculator.modeExtract") },
      ]}
      tabValue={mode}
      onTabChange={(next) => setMode(next as TaxMode)}
      fields={[
        { id: "tp-tax-amount", label: tw("sales-tax-calculator.amountLabel"), value: amount, onChange: setAmount },
        { id: "tp-tax-rate", label: tw("sales-tax-calculator.rateLabel"), value: preset === CUSTOM ? customRate : preset, onChange: (value) => { if (preset === CUSTOM) setCustomRate(value); else setPreset(value); }, suffix: "%" },
        { id: "tp-tax-quantity", label: tw("sales-tax-calculator.quantityLabel"), value: quantity, onChange: setQuantity },
      ]}
      extraInputs={
        <>
        <div className="tp-pc-field tp-pc-extra">
          <label htmlFor="tp-tax-currency">{tw("sales-tax-calculator.currencyLabel")}</label>
          <select id="tp-tax-currency" className="tp-pc-select" value={currency} onChange={(event) => setCurrency(event.target.value as CurrencyCode)}>
            {["USD", "EUR", "GBP", "CAD", "AUD", "INR"].map((code) => <option key={code} value={code}>{code}</option>)}
          </select>
        </div>
        <div className="tp-pc-tabs" role="tablist" aria-label={tw("sales-tax-calculator.rateLabel")}>
          {["0", "5", "10", "20", CUSTOM].map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={preset === option}
              className={preset === option ? "is-on" : ""}
              onClick={() => setPreset(option)}
            >
              {option === CUSTOM ? tw("sales-tax-calculator.rateCustom") : `${option}%`}
            </button>
          ))}
        </div>
        </>
      }
      resultEyebrow={tw("sales-tax-calculator.totalLabel")}
      resultPill={`${percent.format(parsedRate ?? 0)}%`}
      hero={ready && value ? money.format(value.total) : ""}
      stats={[
        { label: tw("sales-tax-calculator.taxLabel"), value: ready && value ? money.format(value.tax) : "" },
        { label: tw("sales-tax-calculator.netLabel"), value: ready && value ? money.format(value.net) : "" },
        { label: tw("sales-tax-calculator.perUnitTotalLabel"), value: ready && value ? money.format(value.perUnitTotal) : "" },
      ]}
      formula={ready && value ? `${money.format(parsedAmount ?? 0)} x ${quantity} x ${percent.format((100 + (parsedRate ?? 0)) / 100)} = ${money.format(value.total)}` : tw("sales-tax-calculator.reportNote")}
      note={tw("sales-tax-calculator.reportNote")}
      error={errorText}
    />
  );
}
