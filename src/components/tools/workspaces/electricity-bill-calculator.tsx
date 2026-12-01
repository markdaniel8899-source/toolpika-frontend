"use client";

import { ProtoCalculatorCard, ProtoSelect } from "@/components/tools/proto-calculator-card";

import { useCallback, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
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
  usePersistedOptions,
} from "@/components/tools/workspace-ui";
import {
  calculateElectricityBill,
  formatEstimateReport,
  DEFAULT_DAYS_PER_MONTH,
  MAX_APPLIANCES,
  type ApplianceInput,
  type ElectricityBillInput,
  type ElectricityErrorCode,
  type WattageUnit,
} from "./electricity-bill-calculator.logic";

const ERROR_ID = "electricity-bill-calculator-error";
const SAMPLE: ApplianceInput[] = [
  { id: "sample-heater", name: "Heater", power: "2000", hours: "4", days: "" },
  { id: "sample-laptop", name: "Laptop", power: "100", hours: "6", days: "" },
  { id: "sample-fridge", name: "Refrigerator", power: "150", hours: "24", days: "" },
];
const EMPTY_DRAFT: ApplianceInput = { id: "draft", name: "", power: "", hours: "", days: "" };

export default function ElectricityBillCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();
  const nextId = useRef(1);

  const { options, update, reset: resetOptions } = usePersistedOptions<{
    wattageUnit: WattageUnit;
    currency: string;
  }>("toolpika:electricity-bill-calculator", { wattageUnit: "W", currency: "USD" });

  const [rows, setRows] = useState<ApplianceInput[]>([]);
  const [draft, setDraft] = useState<ApplianceInput>({ ...EMPTY_DRAFT });
  const [daysPerMonth, setDaysPerMonth] = useState(DEFAULT_DAYS_PER_MONTH);
  const [rate, setRate] = useState("");

  const input = useMemo<ElectricityBillInput>(
    () => ({ appliances: rows, wattageUnit: options.wattageUnit, daysPerMonth, rate, currency: options.currency }),
    [rows, options.wattageUnit, options.currency, daysPerMonth, rate],
  );
  const calculation = useMemo(() => calculateElectricityBill(input), [input]);
  const value = calculation.value;

  const numberFmt = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }),
    [locale],
  );
  const moneyFmt = useMemo(
    () => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [locale],
  );
  const money = useCallback(
    (amount: number) => `${options.currency} ${moneyFmt.format(amount)}`,
    [options.currency, moneyFmt],
  );

  const errorCode: ElectricityErrorCode | undefined = calculation.error?.code;
  const errorText =
    errorCode === "NO_APPLIANCES"
      ? `${tw("electricity-bill-calculator.errorEmpty")} ${tw("electricity-bill-calculator.fixEmpty")}`
      : errorCode === "MISSING_POWER" || errorCode === "MISSING_HOURS" || errorCode === "MISSING_RATE"
        ? `${tw("electricity-bill-calculator.errorMissing")} ${tw("electricity-bill-calculator.fixMissing")}`
        : errorCode === "INVALID_POWER"
          ? `${tw("electricity-bill-calculator.errorPower")} ${tw("electricity-bill-calculator.fixPower")}`
          : errorCode === "INVALID_HOURS"
            ? `${tw("electricity-bill-calculator.errorHours")} ${tw("electricity-bill-calculator.fixHours")}`
            : errorCode === "INVALID_DAYS"
              ? `${tw("electricity-bill-calculator.errorDays")} ${tw("electricity-bill-calculator.fixDays")}`
              : errorCode === "INVALID_RATE"
                ? `${tw("electricity-bill-calculator.errorRate")} ${tw("electricity-bill-calculator.fixRate")}`
                : "";
  const describedBy = errorText ? ERROR_ID : undefined;
  const ready = Boolean(value && !errorText);

  const reportText = useMemo(() => {
    if (!ready || !value) return "";
    return formatEstimateReport(
      value,
      {
        title: tw("electricity-bill-calculator.reportTitle"),
        rate: tw("electricity-bill-calculator.rateLabel"),
        days: tw("electricity-bill-calculator.daysMonthLabel"),
        unit: tw("electricity-bill-calculator.unitKwh"),
        breakdown: tw("electricity-bill-calculator.breakdownTitle"),
        daily: tw("electricity-bill-calculator.dailyKwhLabel"),
        monthly: tw("electricity-bill-calculator.monthlyKwhLabel"),
        yearly: tw("electricity-bill-calculator.yearlyKwhLabel"),
        genericName: tw("electricity-bill-calculator.applianceDefault"),
        note: tw("electricity-bill-calculator.note"),
      },
      { number: (amount) => numberFmt.format(amount), money },
    );
  }, [ready, value, tw, numberFmt, money]);

  const handleCopyShortcut = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopyShortcut);

  const updateDraft = (patch: Partial<ApplianceInput>) => {
    setDraft((previous) => ({ ...previous, ...patch }));
  };
  const addDraft = () => {
    if (rows.length >= MAX_APPLIANCES || !draft.name.trim()) return;
    setRows((previous) => [...previous, { ...draft, id: `row-${nextId.current++}` }]);
    setDraft({ ...EMPTY_DRAFT });
  };
  const removeRow = (id: string) => {
    setRows((previous) => previous.filter((row) => row.id !== id));
  };

  const handleSample = () => {
    setRows(SAMPLE.map((row) => ({ ...row })));
    setDraft({ ...EMPTY_DRAFT });
    setDaysPerMonth(DEFAULT_DAYS_PER_MONTH);
    setRate("0.25");
    update({ wattageUnit: "W", currency: "USD" });
  };
  const handleReset = () => {
    setRows([]);
    setDraft({ ...EMPTY_DRAFT });
    setDaysPerMonth(DEFAULT_DAYS_PER_MONTH);
    setRate("");
    resetOptions();
  };
  return (
    <ProtoCalculatorCard
      slug="electricity-bill-calculator"
      title={tw("electricity-bill-calculator.title")}
      icon="Zap"
      sampleLabel={tw("electricity-bill-calculator.trySample")}
      resetLabel={tw("electricity-bill-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      tabs={[
        { value: "W", label: tw("electricity-bill-calculator.wattageW") },
        { value: "kW", label: tw("electricity-bill-calculator.wattageKw") },
      ]}
      tabValue={options.wattageUnit}
      onTabChange={(next) => update({ wattageUnit: next as WattageUnit })}
      fields={[
        { id: "tp-elec-days", label: tw("electricity-bill-calculator.daysMonthLabel"), value: daysPerMonth, onChange: setDaysPerMonth },
        { id: "tp-elec-rate", label: tw("electricity-bill-calculator.rateLabel"), value: rate, onChange: setRate, suffix: `/kWh` },
      ]}
      extraInputs={
        <>
          <div className="tp-pc-field tp-pc-extra">
            <label htmlFor="tp-elec-currency">{tw("electricity-bill-calculator.currencyLabel")}</label>
            <ProtoSelect
              id="tp-elec-currency"
              value={options.currency}
              options={["USD", "EUR", "GBP", "CAD", "AUD", "INR"].map((code) => ({ value: code, label: code }))}
              onChange={(value) => update({ currency: value })}
            />
          </div>
          <div className="tp-pc-row">
            <div className="tp-pc-field"><label htmlFor="tp-elec-name">{tw("electricity-bill-calculator.nameLabel")}</label><input id="tp-elec-name" value={draft.name} onChange={(event) => updateDraft({ name: event.target.value })} /></div>
            <div className="tp-pc-field"><label htmlFor="tp-elec-power">{tw("electricity-bill-calculator.powerLabel")}</label><input id="tp-elec-power" value={draft.power} onChange={(event) => updateDraft({ power: event.target.value })} inputMode="decimal" /></div>
            <div className="tp-pc-field"><label htmlFor="tp-elec-hours">{tw("electricity-bill-calculator.hoursLabel")}</label><input id="tp-elec-hours" value={draft.hours} onChange={(event) => updateDraft({ hours: event.target.value })} inputMode="decimal" /></div>
          </div>
          <button type="button" className="tp-pc-detail" onClick={addDraft}>{tw("electricity-bill-calculator.addAppliance")}</button>
          <div className="tp-pc-row-list">
            {rows.map((row) => (
              <span key={row.id}>
                {row.name || tw("electricity-bill-calculator.applianceDefault")} · {row.power}{options.wattageUnit}
                <button type="button" onClick={() => removeRow(row.id)} aria-label={tw("electricity-bill-calculator.removeAppliance")}>x</button>
              </span>
            ))}
          </div>
        </>
      }
      resultEyebrow={tw("electricity-bill-calculator.heroLabel")}
      resultPill={`${daysPerMonth} days`}
      hero={ready && value ? money(value.monthlyCost) : ""}
      stats={[
        { label: tw("electricity-bill-calculator.dailyKwhLabel"), value: ready && value ? numberFmt.format(value.dailyKwh) : "" },
        { label: tw("electricity-bill-calculator.monthlyKwhLabel"), value: ready && value ? numberFmt.format(value.monthlyKwh) : "" },
        { label: tw("electricity-bill-calculator.yearlyCostLabel"), value: ready && value ? money(value.yearlyCost) : "" },
      ]}
      formula={ready && value ? `${numberFmt.format(value.monthlyKwh)} kWh x ${rate} = ${money(value.monthlyCost)}` : tw("electricity-bill-calculator.note")}
      note={tw("electricity-bill-calculator.note")}
      error={errorText}
    />
  );
}
