"use client";

import { ProtoCalculatorCard } from "@/components/tools/proto-calculator-card";

import { useCallback, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Fuel as FuelIcon } from "lucide-react";
import {
  CheckboxRow,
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
  calculateFuelCost,
  DEFAULTS,
  formatFuelReport,
  priceUnitFor,
  type DistanceUnit,
  type EfficiencyUnit,
  type FuelPriceUnit,
} from "./fuel-cost-calculator.logic";

const ERROR_ID = "fuel-cost-calculator-error";
const EFFICIENCY_UNITS: readonly EfficiencyUnit[] = ["kmpl", "lp100", "mpgUs", "mpgUk"];
const EFFICIENCY_LABEL_KEYS: Record<EfficiencyUnit, string> = {
  kmpl: "effKmpl", lp100: "effLp100", mpgUs: "effMpgUs", mpgUk: "effMpgUk",
};
const PRICE_LABEL_KEYS: Record<FuelPriceUnit, string> = {
  liter: "priceLiter", usGallon: "priceUsGallon", imperialGallon: "priceImperialGallon",
};

export default function FuelCostCalculator() {
  const t = useTranslations("toolUi");
  const tw = useTranslations("tools");
  const locale = useLocale();

  const [distance, setDistance] = useState("");
  const [distanceUnit, setDistanceUnit] = useState<DistanceUnit>("km");
  const [efficiencyUnit, setEfficiencyUnit] = useState<EfficiencyUnit>("lp100");
  const [efficiency, setEfficiency] = useState("");
  const [price, setPrice] = useState("");
  const [roundTrip, setRoundTrip] = useState(false);
  const [split, setSplit] = useState("");

  const input = useMemo(
    () => ({ distance, distanceUnit, efficiencyUnit, efficiency, price, roundTrip, split }),
    [distance, distanceUnit, efficiencyUnit, efficiency, price, roundTrip, split],
  );
  const calculation = useMemo(() => calculateFuelCost(input), [input]);
  const estimate = calculation.value;

  const money = useMemo(
    () => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [locale],
  );
  const volume = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }),
    [locale],
  );
  const priceUnit = priceUnitFor(efficiencyUnit);
  const priceUnitLabel = tw(`fuel-cost-calculator.${PRICE_LABEL_KEYS[priceUnit]}`);
  const distanceOptions = useMemo(
    () => [
      { value: "km" as const, label: tw("fuel-cost-calculator.distanceKm") },
      { value: "mi" as const, label: tw("fuel-cost-calculator.distanceMi") },
    ],
    [tw],
  );
  const efficiencyOptions = useMemo(
    () => EFFICIENCY_UNITS.map((value) => ({ value, label: tw(`fuel-cost-calculator.${EFFICIENCY_LABEL_KEYS[value]}`) })),
    [tw],
  );
  const distanceUnitLabel = distanceUnit === "km" ? tw("fuel-cost-calculator.unitKm") : tw("fuel-cost-calculator.unitMi");
  const efficiencyUnitLabel = tw(`fuel-cost-calculator.${EFFICIENCY_LABEL_KEYS[efficiencyUnit]}`);

  const errorText = useMemo(() => {
    const code = calculation.error?.code;
    if (code === "MISSING_DISTANCE" || code === "MISSING_EFFICIENCY" || code === "MISSING_PRICE" || code === "MISSING_SPLIT") {
      return `${tw("fuel-cost-calculator.errorMissing")} ${tw("fuel-cost-calculator.fixMissing")}`;
    }
    if (code === "INVALID_NUMBER") return `${tw("fuel-cost-calculator.errorInvalid")} ${tw("fuel-cost-calculator.fixInvalid")}`;
    if (code === "NOT_POSITIVE") return `${tw("fuel-cost-calculator.errorNotPositive")} ${tw("fuel-cost-calculator.fixNotPositive")}`;
    if (code === "INVALID_SPLIT") return `${tw("fuel-cost-calculator.errorSplit")} ${tw("fuel-cost-calculator.fixSplit")}`;
    return "";
  }, [calculation.error, tw]);
  const describedBy = errorText ? ERROR_ID : undefined;
  const ready = Boolean(estimate && !errorText);

  const reportText = useMemo(() => {
    if (!ready || !estimate) return "";
    return formatFuelReport(
      estimate,
      input,
      {
        title: tw("fuel-cost-calculator.reportTitle"),
        distance: tw("fuel-cost-calculator.distanceLabel"),
        efficiency: tw("fuel-cost-calculator.efficiencyLabel"),
        price: tw("fuel-cost-calculator.priceLabel"),
        roundTrip: tw("fuel-cost-calculator.roundTripLabel"),
        split: tw("fuel-cost-calculator.splitLabel"),
        fuel: tw("fuel-cost-calculator.fuelLitersLabel"),
        cost: tw("fuel-cost-calculator.costLabel"),
        perPerson: tw("fuel-cost-calculator.costPerPersonLabel"),
        perKm: tw("fuel-cost-calculator.costPerKmLabel"),
        note: tw("fuel-cost-calculator.reportNote"),
        roundTripOn: tw("fuel-cost-calculator.roundTripOn"),
        roundTripOff: tw("fuel-cost-calculator.roundTripOff"),
      },
      distanceUnitLabel,
      efficiencyUnitLabel,
      priceUnitLabel,
      (value) => money.format(value),
    );
  }, [ready, estimate, input, tw, distanceUnitLabel, efficiencyUnitLabel, priceUnitLabel, money]);

  const handleCopy = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopy);

  const handleSample = () => {
    setDistance(DEFAULTS.distance);
    setDistanceUnit(DEFAULTS.distanceUnit);
    setEfficiencyUnit(DEFAULTS.efficiencyUnit);
    setEfficiency(DEFAULTS.efficiency);
    setPrice(DEFAULTS.price);
    setRoundTrip(DEFAULTS.roundTrip);
    setSplit(DEFAULTS.split);
  };
  const handleReset = () => {
    setDistance("");
    setDistanceUnit("km");
    setEfficiencyUnit("lp100");
    setEfficiency("");
    setPrice("");
    setRoundTrip(false);
    setSplit("");
  };
  return (
    <ProtoCalculatorCard
      slug="fuel-cost-calculator"
      title={tw("fuel-cost-calculator.title")}
      icon="Fuel"
      sampleLabel={tw("fuel-cost-calculator.trySample")}
      resetLabel={tw("fuel-cost-calculator.reset")}
      onSample={handleSample}
      onReset={handleReset}
      tabs={efficiencyOptions}
      tabValue={efficiencyUnit}
      onTabChange={(next) => setEfficiencyUnit(next as EfficiencyUnit)}
      roundPill={{ label: tw("fuel-cost-calculator.roundTripLabel"), pressed: roundTrip, onChange: () => setRoundTrip(!roundTrip) }}
      fields={[
        { id: "tp-fuel-distance", label: tw("fuel-cost-calculator.distanceLabel"), value: distance, onChange: setDistance, suffix: distanceUnitLabel },
        { id: "tp-fuel-efficiency", label: tw("fuel-cost-calculator.efficiencyLabel"), value: efficiency, onChange: setEfficiency, suffix: efficiencyUnitLabel },
        { id: "tp-fuel-price", label: tw("fuel-cost-calculator.priceLabel"), value: price, onChange: setPrice, suffix: priceUnitLabel },
        { id: "tp-fuel-split", label: tw("fuel-cost-calculator.splitLabel"), value: split, onChange: setSplit },
      ]}
      extraInputs={
        <div className="tp-pc-tabs" role="tablist" aria-label={tw("fuel-cost-calculator.distanceLabel")}>
          {distanceOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={distanceUnit === option.value}
              className={distanceUnit === option.value ? "is-on" : ""}
              onClick={() => setDistanceUnit(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      }
      resultEyebrow={tw("fuel-cost-calculator.costLabel")}
      resultPill={efficiencyUnitLabel}
      hero={ready && estimate ? money.format(estimate.cost) : ""}
      stats={[
        { label: tw("fuel-cost-calculator.fuelLitersLabel"), value: ready && estimate ? `${volume.format(estimate.litersNeeded)} L` : "" },
        { label: tw("fuel-cost-calculator.costPerPersonLabel"), value: ready && estimate ? money.format(estimate.costPerPerson) : "" },
        { label: tw("fuel-cost-calculator.costPerKmLabel"), value: ready && estimate ? money.format(estimate.costPerKm) : "" },
      ]}
      formula={ready && estimate ? `${distance} x ${efficiency} / 100 x ${price} = ${money.format(estimate.cost)}` : tw("fuel-cost-calculator.reportNote")}
      note={tw("fuel-cost-calculator.reportNote")}
      error={errorText}
    />
  );
}
