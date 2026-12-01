"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { TrendingUp } from "lucide-react";
import {
  CopyButton,
  NumberStepper,
  Stat,
  ToolBadge,
  ToolEmpty,
  ToolField,
  ToolPane,
  ToolShell,
} from "@/components/tools/workspace-ui";
import {
  calculateRentVsBuy,
  DEFAULT_RENT_VS_BUY_INPUT,
  formatRentVsBuyReport,
  SAMPLE_RENT_VS_BUY_INPUT,
  type RentVsBuyErrorCode,
  type RentVsBuyInput,
} from "./rent-vs-buy-calculator.logic";

const ERROR_ID = "tp-rent-buy-error";

function parseValue(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed) return Number.NaN;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : Number.NaN;
}

export default function RentVsBuyCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();

  const [monthlyRent, setMonthlyRent] = useState(
    String(DEFAULT_RENT_VS_BUY_INPUT.monthlyRent),
  );
  const [homePrice, setHomePrice] = useState(
    String(DEFAULT_RENT_VS_BUY_INPUT.homePrice),
  );
  const [downPayment, setDownPayment] = useState(
    String(DEFAULT_RENT_VS_BUY_INPUT.downPayment),
  );
  const [annualRate, setAnnualRate] = useState(
    String(DEFAULT_RENT_VS_BUY_INPUT.annualRate),
  );
  const [years, setYears] = useState(String(DEFAULT_RENT_VS_BUY_INPUT.years));

  const allFilled = [monthlyRent, homePrice, downPayment, annualRate, years].every(
    (value) => value.trim().length > 0,
  );
  const invalidTyped = [monthlyRent, homePrice, downPayment, annualRate, years].some(
    (value) => value.trim().length > 0 && !Number.isFinite(parseValue(value)),
  );

  const input: RentVsBuyInput = useMemo(
    () => ({
      monthlyRent: parseValue(monthlyRent),
      homePrice: parseValue(homePrice),
      downPayment: parseValue(downPayment),
      annualRate: parseValue(annualRate),
      years: parseValue(years),
    }),
    [monthlyRent, homePrice, downPayment, annualRate, years],
  );

  const result = useMemo(() => calculateRentVsBuy(input), [input]);

  const money = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        maximumFractionDigits: 0,
      }),
    [locale],
  );
  const precise = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    [locale],
  );
  const formatMoney = useCallback(
    (value: number) => money.format(Math.round(value)),
    [money],
  );
  const formatPrecise = useCallback(
    (value: number) => precise.format(value),
    [precise],
  );

  const errorCode: RentVsBuyErrorCode | undefined = result.error;
  const errorText = invalidTyped
    ? `${tw("rent-vs-buy-calculator.errorInvalid")} ${tw("rent-vs-buy-calculator.fixInvalid")}`
    : errorCode === "OUT_OF_RANGE"
      ? `${tw("rent-vs-buy-calculator.errorRange")} ${tw("rent-vs-buy-calculator.fixRange")}`
      : errorCode === "DOWN_TOO_LARGE"
        ? `${tw("rent-vs-buy-calculator.errorDown")} ${tw("rent-vs-buy-calculator.fixDown")}`
        : "";
  const ready = allFilled && !invalidTyped && !result.error;

  const reportText = useMemo(() => {
    if (!ready) return "";
    return formatRentVsBuyReport(
      result,
      {
        title: tw("rent-vs-buy-calculator.reportTitle"),
        rentTotal: tw("rent-vs-buy-calculator.rentTotalLabel"),
        buyTotal: tw("rent-vs-buy-calculator.buyTotalLabel"),
        difference: tw("rent-vs-buy-calculator.heroLabel"),
        cheaper: tw("rent-vs-buy-calculator.cheaperLabel"),
        cheaperRent: tw("rent-vs-buy-calculator.cheaperRent"),
        cheaperBuy: tw("rent-vs-buy-calculator.cheaperBuy"),
        monthlyPI: tw("rent-vs-buy-calculator.monthlyPILabel"),
        loanAmount: tw("rent-vs-buy-calculator.loanLabel"),
        breakEven: tw("rent-vs-buy-calculator.breakEvenLabel"),
        breakEvenReached: tw("rent-vs-buy-calculator.breakEvenReached"),
        breakEvenNone: tw("rent-vs-buy-calculator.breakEvenNone"),
        tableTitle: tw("rent-vs-buy-calculator.tableTitle"),
        columnYear: tw("rent-vs-buy-calculator.columnYear"),
        columnRent: tw("rent-vs-buy-calculator.columnRent"),
        columnBuy: tw("rent-vs-buy-calculator.columnBuy"),
        note: tw("rent-vs-buy-calculator.reportNote"),
      },
      formatMoney,
    );
  }, [ready, result, tw, formatMoney]);

  const handleSample = () => {
    setMonthlyRent(String(SAMPLE_RENT_VS_BUY_INPUT.monthlyRent));
    setHomePrice(String(SAMPLE_RENT_VS_BUY_INPUT.homePrice));
    setDownPayment(String(SAMPLE_RENT_VS_BUY_INPUT.downPayment));
    setAnnualRate(String(SAMPLE_RENT_VS_BUY_INPUT.annualRate));
    setYears(String(SAMPLE_RENT_VS_BUY_INPUT.years));
  };

  const handleReset = () => {
    setMonthlyRent("");
    setHomePrice("");
    setDownPayment("");
    setAnnualRate("");
    setYears("");
  };
  return (
    <ProtoCalculatorCard
      slug="rent-vs-buy-calculator"
      title={tw("rent-vs-buy-calculator.title")}
      icon="House"
      sampleLabel={tw("rent-vs-buy-calculator.trySample")}
      resetLabel={tw("rent-vs-buy-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      fields={[
        { id: "tp-rb-rent", label: tw("rent-vs-buy-calculator.rentLabel"), value: monthlyRent, onChange: setMonthlyRent },
        { id: "tp-rb-price", label: tw("rent-vs-buy-calculator.priceLabel"), value: homePrice, onChange: setHomePrice },
        { id: "tp-rb-down", label: tw("rent-vs-buy-calculator.downLabel"), value: downPayment, onChange: setDownPayment },
        { id: "tp-rb-rate", label: tw("rent-vs-buy-calculator.rateLabel"), value: annualRate, onChange: setAnnualRate, suffix: "%" },
        { id: "tp-rb-years", label: tw("rent-vs-buy-calculator.yearsLabel"), value: years, onChange: setYears, suffix: "yr" },
      ]}
      resultEyebrow={tw("rent-vs-buy-calculator.rentTotalLabel")}
      resultPill={`${years || 0} yr`}
      hero={ready ? formatMoney(result.rentTotal) : ""}
      stats={[
        { label: tw("rent-vs-buy-calculator.buyTotalLabel"), value: ready ? formatMoney(result.buyTotal) : "" },
        { label: tw("rent-vs-buy-calculator.heroLabel"), value: ready ? formatMoney(result.difference) : "" },
        { label: tw("rent-vs-buy-calculator.breakEvenLabel"), value: ready && result.breakEvenYear !== null ? tw("rent-vs-buy-calculator.breakEvenReached", { year: result.breakEvenYear }) : tw("rent-vs-buy-calculator.breakEvenNone") },
      ]}
      formula={ready ? `${formatMoney(parseValue(monthlyRent))} x 12 x ${years} = ${formatMoney(result.rentTotal)}` : tw("rent-vs-buy-calculator.reportNote")}
      note={tw("rent-vs-buy-calculator.reportNote")}
      error={errorText}
    />
  );
}
