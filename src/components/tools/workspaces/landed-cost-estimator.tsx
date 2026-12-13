"use client";

import { useCallback, useMemo, useState } from "react";
import { useLocale } from "next-intl";
import { Calculator } from "lucide-react";
import {
  CopyButton,
  CurrencySelect,
  DownloadButton,
  HeroValue,
  StackBar,
  Stat,
  ToolEmpty,
  ToolField,
  ToolPane,
  ToolShell,
  numericInput,
  selectClassName,
  useCopyShortcut,
  type CalculatorCurrency,
} from "@/components/tools/workspace-ui";
import { useToolUi } from "./pdf-i18n";
import {
  calculateLandedCost,
  DEFAULTS,
  type LandedCostInput,
} from "./landed-cost-estimator.logic";

const SLUG = "landed-cost-estimator";

export default function LandedCostEstimator() {
  const ui = useToolUi(SLUG);
  const locale = useLocale();

  const labels = useMemo(() => ({
    title: ui.read("toolTitle", "Landed cost estimator"),
    input: ui.read("inputLabel", "Shipment figures"),
    output: ui.read("outputLabel", "Landed cost breakdown"),
    sample: ui.read("sampleLabel", "Try sample"),
    clear: ui.read("clearLabel", "Clear"),
    copy: ui.read("copyLabel", "Copy"),
    copied: ui.read("copiedLabel", "Copied"),
    download: ui.read("downloadLabel", "Download"),
    empty: ui.read("emptyHint", "Enter the shipment figures to see the landed unit cost and margin."),
    error: ui.read("errorHint", "Enter every figure as a number, with more than zero units, a selling price and duty and tax rates below 100 percent."),
    result: ui.read("resultLabel", "Landed unit cost"),
    currency: ui.read("currencyLabel", "Currency"),
    costStackLabel: ui.read("costStackLabel", "Where the unit cost goes"),
    privacy: ui.read("privacyRibbon", "Processed 100% locally in your browser."),
    units: ui.read("unitsLabel", "Units in shipment"),
    productValue: ui.read("productValueLabel", "Product value"),
    freight: ui.read("freightLabel", "Freight"),
    insurance: ui.read("insuranceLabel", "Insurance"),
    duty: ui.read("dutyLabel", "Customs duty %"),
    tax: ui.read("taxLabel", "Import VAT or GST %"),
    sellingPrice: ui.read("sellingPriceLabel", "Selling price per unit"),
    customsDuty: ui.read("customsDutyLabel", "Customs duty"),
    importTax: ui.read("importTaxLabel", "Import VAT or GST"),
    freightPerUnit: ui.read("freightPerUnitLabel", "Freight per unit"),
    insurancePerUnit: ui.read("insurancePerUnitLabel", "Insurance per unit"),
    taxBase: ui.read("taxBaseLabel", "Taxable base"),
    totalLanded: ui.read("totalLandedLabel", "Total landed cost"),
    revenue: ui.read("revenueLabel", "Sales revenue"),
    netProfit: ui.read("netProfitLabel", "Net profit"),
    netMargin: ui.read("netMarginLabel", "Net selling margin"),
    reportTitle: ui.read("reportTitle", "Landed cost report"),
    unitsPlaceholder: ui.read("unitsPlaceholder", "e.g. 500"),
    productValuePlaceholder: ui.read("productValuePlaceholder", "e.g. 2500"),
    freightPlaceholder: ui.read("freightPlaceholder", "e.g. 300"),
    insurancePlaceholder: ui.read("insurancePlaceholder", "e.g. 50"),
    dutyPlaceholder: ui.read("dutyPlaceholder", "e.g. 5"),
    taxPlaceholder: ui.read("taxPlaceholder", "e.g. 10"),
    sellingPricePlaceholder: ui.read("sellingPricePlaceholder", "e.g. 12.50"),
    formula: ui.read("formulaLabel", "Duty = product value x duty rate. Import tax = (product value + duty + freight + insurance) x tax rate. Landed unit cost = total landed cost / units."),
  }), [ui]);

  const [currency, setCurrency] = useState<CalculatorCurrency>("USD");
  const [units, setUnits] = useState("");
  const [productValue, setProductValue] = useState("");
  const [freight, setFreight] = useState("");
  const [insurance, setInsurance] = useState("");
  const [dutyPercent, setDutyPercent] = useState("");
  const [taxPercent, setTaxPercent] = useState("");
  const [sellingPricePerUnit, setSellingPricePerUnit] = useState("");

  const input = useMemo<LandedCostInput>(() => ({
    units,
    productValue,
    freight,
    insurance,
    dutyPercent,
    taxPercent,
    sellingPricePerUnit,
  }), [units, productValue, freight, insurance, dutyPercent, taxPercent, sellingPricePerUnit]);

  const calculation = useMemo(() => calculateLandedCost(input), [input]);
  const errorText = calculation.error ? labels.error : "";
  const ready = !calculation.error;

  const amount = useMemo(
    () => new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [locale, currency],
  );
  const count = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }),
    [locale],
  );
  const percent = useMemo(
    () => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [locale],
  );

  const reportText = useMemo(() => {
    if (!ready || !calculation) return "";
    return [
      labels.reportTitle,
      `${labels.result}: ${amount.format(calculation.landedUnitCost)}`,
      `${labels.units}: ${count.format(Number(units))}`,
      `${labels.productValue}: ${amount.format(Number(productValue))}`,
      `${labels.customsDuty}: ${amount.format(calculation.customsDuty)}`,
      `${labels.freight}: ${amount.format(Number(freight))}`,
      `${labels.freightPerUnit}: ${amount.format(calculation.freightPerUnit)}`,
      `${labels.insurance}: ${amount.format(Number(insurance))}`,
      `${labels.insurancePerUnit}: ${amount.format(calculation.insurancePerUnit)}`,
      `${labels.taxBase}: ${amount.format(calculation.taxBase)}`,
      `${labels.importTax}: ${amount.format(calculation.importTax)}`,
      `${labels.totalLanded}: ${amount.format(calculation.totalLandedCost)}`,
      `${labels.revenue}: ${amount.format(calculation.totalRevenue)}`,
      `${labels.netProfit}: ${amount.format(calculation.netProfit)}`,
      `${labels.netMargin}: ${percent.format(calculation.netMarginPercent)}%`,
      "",
      labels.formula,
    ].join("\n");
  }, [ready, calculation, labels, amount, count, percent, units, productValue, freight, insurance]);

  const handleCopy = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopy);

  const handleSample = () => {
    setUnits(DEFAULTS.units);
    setProductValue(DEFAULTS.productValue);
    setFreight(DEFAULTS.freight);
    setInsurance(DEFAULTS.insurance);
    setDutyPercent(DEFAULTS.dutyPercent);
    setTaxPercent(DEFAULTS.taxPercent);
    setSellingPricePerUnit(DEFAULTS.sellingPricePerUnit);
  };

  const handleReset = () => {
    setUnits("");
    setProductValue("");
    setFreight("");
    setInsurance("");
    setDutyPercent("");
    setTaxPercent("");
    setSellingPricePerUnit("");
  };

  const invalid = Boolean(errorText);
  return (
    <ToolShell
      slug={SLUG}
      title={labels.title}
      icon="Globe"
      sampleLabel={labels.sample}
      resetLabel={labels.clear}
      onSample={handleSample}
      onReset={handleReset}
      ribbonNote={labels.privacy}
      bodyClassName="tp-image-body--6-6"
      input={
        <ToolPane id="lc-input-title" title={labels.input}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CurrencySelect id="lc-currency" label={labels.currency} value={currency} onChange={setCurrency} className={selectClassName} />
            <ToolField label={labels.units} htmlFor="lc-units">
              <input
                id="lc-units"
                className={selectClassName}
                value={units}
                onChange={(event) => setUnits(numericInput(event.target.value))}
                placeholder={labels.unitsPlaceholder}
                inputMode="decimal"
                autoComplete="off"
                dir="ltr"
                aria-invalid={invalid}
              />
            </ToolField>
            <ToolField label={labels.productValue} htmlFor="lc-value">
              <input
                id="lc-value"
                className={selectClassName}
                value={productValue}
                onChange={(event) => setProductValue(numericInput(event.target.value))}
                placeholder={labels.productValuePlaceholder}
                inputMode="decimal"
                autoComplete="off"
                dir="ltr"
                aria-invalid={invalid}
              />
            </ToolField>
            <ToolField label={labels.freight} htmlFor="lc-freight">
              <input
                id="lc-freight"
                className={selectClassName}
                value={freight}
                onChange={(event) => setFreight(numericInput(event.target.value))}
                placeholder={labels.freightPlaceholder}
                inputMode="decimal"
                autoComplete="off"
                dir="ltr"
                aria-invalid={invalid}
              />
            </ToolField>
            <ToolField label={labels.insurance} htmlFor="lc-insurance">
              <input
                id="lc-insurance"
                className={selectClassName}
                value={insurance}
                onChange={(event) => setInsurance(numericInput(event.target.value))}
                placeholder={labels.insurancePlaceholder}
                inputMode="decimal"
                autoComplete="off"
                dir="ltr"
                aria-invalid={invalid}
              />
            </ToolField>
            <ToolField label={labels.duty} htmlFor="lc-duty">
              <input
                id="lc-duty"
                className={selectClassName}
                value={dutyPercent}
                onChange={(event) => setDutyPercent(numericInput(event.target.value))}
                placeholder={labels.dutyPlaceholder}
                inputMode="decimal"
                autoComplete="off"
                dir="ltr"
                aria-invalid={invalid}
              />
            </ToolField>
            <ToolField label={labels.tax} htmlFor="lc-tax">
              <input
                id="lc-tax"
                className={selectClassName}
                value={taxPercent}
                onChange={(event) => setTaxPercent(numericInput(event.target.value))}
                placeholder={labels.taxPlaceholder}
                inputMode="decimal"
                autoComplete="off"
                dir="ltr"
                aria-invalid={invalid}
              />
            </ToolField>
            <ToolField label={labels.sellingPrice} htmlFor="lc-price">
              <input
                id="lc-price"
                className={selectClassName}
                value={sellingPricePerUnit}
                onChange={(event) => setSellingPricePerUnit(numericInput(event.target.value))}
                placeholder={labels.sellingPricePlaceholder}
                inputMode="decimal"
                autoComplete="off"
                dir="ltr"
                aria-invalid={invalid}
              />
            </ToolField>
          </div>
          <p className="tp-tool-hint">{labels.formula}</p>
        </ToolPane>
      }
      result={
        <ToolPane
          id="lc-result-title"
          title={labels.output}
          result
        >
          {!ready || !calculation ? (
            <ToolEmpty icon={<Calculator className="h-5 w-5" aria-hidden="true" />} title={labels.empty} hint={errorText || undefined} />
          ) : (
            <div className="flex flex-col gap-4">
              <HeroValue
                label={`${labels.result} · ${currency}`}
                value={amount.format(calculation.landedUnitCost)}
                note={`${labels.units}: ${count.format(Number(units))}`}
              />
              <StackBar
                label={labels.costStackLabel}
                segments={[
                  {
                    label: labels.productValue,
                    value: Math.max(0, calculation.landedUnitCost - calculation.customsDuty - calculation.importTax - calculation.freightPerUnit - calculation.insurancePerUnit),
                    color: "#4f46e5",
                  },
                  { label: labels.freightPerUnit, value: Math.max(0, calculation.freightPerUnit), color: "#0d9488" },
                  { label: labels.insurancePerUnit, value: Math.max(0, calculation.insurancePerUnit), color: "#d97706" },
                  { label: labels.customsDuty, value: Math.max(0, calculation.customsDuty), color: "#0284c7" },
                  { label: labels.importTax, value: Math.max(0, calculation.importTax), color: "#7c3aed" },
                ]}
              />
              <dl className="grid grid-cols-2 gap-3">
                <Stat label={labels.customsDuty} value={amount.format(calculation.customsDuty)} />
                <Stat label={labels.importTax} value={amount.format(calculation.importTax)} />
                <Stat label={labels.freightPerUnit} value={amount.format(calculation.freightPerUnit)} />
                <Stat label={labels.insurancePerUnit} value={amount.format(calculation.insurancePerUnit)} />
              </dl>
              <div className="tp-tool-group tp-tool-group--flush">
                <span className="tp-tool-group-title">{labels.netMargin}</span>
                <output dir="ltr" className="tp-hero-value-text">{`${percent.format(calculation.netMarginPercent)}%`}</output>
                <p className="tp-tool-hint">{`${labels.netProfit}: ${amount.format(calculation.netProfit)}`}</p>
              </div>
              <dl className="grid grid-cols-2 gap-3">
                <Stat label={labels.totalLanded} value={amount.format(calculation.totalLandedCost)} />
                <Stat label={labels.revenue} value={amount.format(calculation.totalRevenue)} />
              </dl>
              <div className="flex flex-wrap justify-center gap-2" style={{ marginTop: 4 }}>
                <CopyButton text={reportText} label={labels.copy} copiedLabel={labels.copied} />
                <DownloadButton
                  content={reportText}
                  fileName={`${SLUG}-report.txt`}
                  label={labels.download}
                  variant="primary"
                />
              </div>
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
