"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Percent } from "lucide-react";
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
  calculateDiscount,
  DEFAULTS,
  type DiscountInput,
  type DiscountMode,
} from "./discount-calculator.logic";

const ERROR_ID = "tp-discount-error";
const RESULT_ERROR_ID = "tp-discount-result-error";

function parseValue(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

export default function DiscountCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();
  const [price, setPrice] = useState("");
  const [mode, setMode] = useState<DiscountMode>(DEFAULTS.mode);
  const [discount, setDiscount] = useState("");
  const [coupon, setCoupon] = useState("");
  const [taxRate, setTaxRate] = useState("");
  const [includeExtras, setIncludeExtras] = useState(false);
  const { copy, reset } = useCopyFeedback();

  const modeOptions = useMemo(
    () => [
      { value: "percent", label: tw("discount-calculator.modePercent") },
      { value: "amount", label: tw("discount-calculator.modeAmount") },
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

  const parsedPrice = parseValue(price);
  const parsedDiscount = parseValue(discount);
  const parsedCoupon = parseValue(coupon);
  const parsedTax = parseValue(taxRate);

  const invalidPrice = price.trim().length > 0 && parsedPrice === null;
  const invalidDiscount =
    discount.trim().length > 0 && parsedDiscount === null;
  const invalidCoupon =
    includeExtras && coupon.trim().length > 0 && parsedCoupon === null;
  const invalidTax =
    includeExtras && taxRate.trim().length > 0 && parsedTax === null;
  const invalid =
    invalidPrice || invalidDiscount || invalidCoupon || invalidTax;

  const allFilled =
    price.trim().length > 0 &&
    discount.trim().length > 0 &&
    (!includeExtras || coupon.trim().length > 0) &&
    (!includeExtras || taxRate.trim().length > 0);

  const result = useMemo(() => {
    if (parsedPrice === null || parsedDiscount === null) return null;
    const input: DiscountInput = {
      price: parsedPrice,
      mode,
      discount: parsedDiscount,
      coupon: includeExtras ? (parsedCoupon ?? 0) : 0,
      taxPercent: includeExtras ? (parsedTax ?? 0) : 0,
      includeExtras,
    };
    return calculateDiscount(input);
  }, [parsedPrice, parsedDiscount, parsedCoupon, parsedTax, mode, includeExtras]);

  const errorText = invalid
    ? `${tw("discount-calculator.errorInvalid")} ${tw("discount-calculator.fixInvalid")}`
    : result?.error
      ? `${tw("discount-calculator.errorRange")} ${tw("discount-calculator.fixRange")}`
      : "";
  const describedBy = errorText ? ERROR_ID : undefined;

  const reportText = useMemo(() => {
    if (!result || result.error || !allFilled || errorText) return "";
    const discountLabel =
      mode === "percent"
        ? `${tw("discount-calculator.discountLabel")} (${percent.format(parsedDiscount ?? 0)}%)`
        : tw("discount-calculator.discountLabel");
    return [
      tw("discount-calculator.copyTitle"),
      `${tw("discount-calculator.originalLabel")}: ${money.format(result.price)}`,
      `${discountLabel}: ${money.format(result.discountAmount)}`,
      `${tw("discount-calculator.couponLabel")}: ${money.format(result.couponAmount)}`,
      `${tw("discount-calculator.taxLabel")}: ${money.format(result.tax)}`,
      `${tw("discount-calculator.savingsLabel")}: ${money.format(result.savings)}`,
      `${tw("discount-calculator.finalLabel")}: ${money.format(result.finalPrice)}`,
    ].join("\n");
  }, [result, allFilled, errorText, mode, parsedDiscount, percent, money, tw]);

  const handleCopy = useCallback(() => {
    if (reportText) void copy(reportText);
  }, [copy, reportText]);
  useCopyShortcut(handleCopy);

  const handleSample = useCallback(() => {
    setPrice(String(DEFAULTS.price));
    setMode(DEFAULTS.mode);
    setDiscount(String(DEFAULTS.discount));
    setCoupon(String(DEFAULTS.coupon));
    setTaxRate(String(DEFAULTS.taxPercent));
    setIncludeExtras(DEFAULTS.includeExtras);
    reset();
  }, [reset]);

  const handleReset = useCallback(() => {
    setPrice("");
    setMode("percent");
    setDiscount("");
    setCoupon("");
    setTaxRate("");
    setIncludeExtras(false);
    reset();
  }, [reset]);
  return (
    <ProtoCalculatorCard
      slug="discount-calculator"
      title={tw("discount-calculator.title")}
      icon="BadgePercent"
      sampleLabel={tw("discount-calculator.trySample")}
      resetLabel={tw("discount-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      tabs={modeOptions}
      tabValue={mode}
      onTabChange={(next) => { setMode(next as DiscountMode); reset(); }}
      extraInputs={
        <button
          type="button"
          className="tp-pc-round"
          aria-pressed={includeExtras}
          onClick={() => { setIncludeExtras(!includeExtras); reset(); }}
        >
          <span className="tp-pc-dot" aria-hidden="true" />
          {tw("discount-calculator.extraToggleLabel")}
        </button>
      }
      fields={[
        { id: "tp-discount-price", label: tw("discount-calculator.priceLabel"), value: price, onChange: setPrice },
        { id: "tp-discount-value", label: mode === "percent" ? tw("discount-calculator.percentLabel") : tw("discount-calculator.amountLabel"), value: discount, onChange: setDiscount, suffix: mode === "percent" ? "%" : undefined },
        ...(includeExtras ? [{ id: "tp-discount-coupon", label: tw("discount-calculator.couponLabel"), value: coupon, onChange: setCoupon }] : []),
        ...(includeExtras ? [{ id: "tp-discount-tax", label: tw("discount-calculator.taxRateLabel"), value: taxRate, onChange: setTaxRate, suffix: "%" }] : []),
      ]}
      resultEyebrow={tw("discount-calculator.finalLabel")}
      resultPill={`${parsedDiscount ?? 0}% off`}
      hero={result && !result.error && !errorText ? money.format(result.finalPrice) : ""}
      stats={[
        { label: tw("discount-calculator.savingsLabel"), value: result && !result.error ? money.format(result.savings) : "" },
        { label: tw("discount-calculator.taxLabel"), value: result && !result.error ? money.format(result.tax) : "" },
        { label: tw("discount-calculator.originalLabel"), value: result && !result.error ? money.format(result.price) : "" },
      ]}
      formula={result && !result.error ? `${money.format(result.price)} x ${percent.format(100 - (parsedDiscount ?? 0))}% = ${money.format(result.finalPrice)}` : tw("discount-calculator.formulaTitle")}
      note={result?.capped ? tw("discount-calculator.cappedNote") : undefined}
      error={errorText}
    />
  );
}
