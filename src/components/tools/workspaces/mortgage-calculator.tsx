"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { House } from "lucide-react";
import {
  CopyButton,
  CurrencySelect,
  DownloadButton,
  HeroValue,
  Stat,
  ToolEmpty,
  ToolField,
  ToolPane,
  ToolShell,
  numericInput,
  selectClassName,
  type CalculatorCurrency,
} from "@/components/tools/workspace-ui";
import {
  DEFAULT_MORTGAGE,
  calculateMortgage,
  describeExtra,
  mortgageReport,
  formatTerm,
  type MortgageInput,
} from "./mortgage-calculator.logic";

const SLUG = "mortgage-calculator";

export default function MortgageCalculator() {
  const tw = useTranslations("tools");
  const locale = useLocale();
  const [principal, setPrincipal] = useState("");
  const [rate, setRate] = useState("5.5");
  const [years, setYears] = useState("30");
  const [tax, setTax] = useState("350");
  const [insurance, setInsurance] = useState("120");
  const [hoa, setHoa] = useState("0");
  const [extra, setExtra] = useState("200");
  const [currency, setCurrency] = useState<CalculatorCurrency>("USD");

  const input = useMemo<MortgageInput>(
    () => ({
      principal: Number(principal),
      annualRate: Number(rate),
      years: Number(years),
      tax: Number(tax),
      insurance: Number(insurance),
      hoa: Number(hoa),
      extraMonthly: Number(extra),
    }),
    [principal, rate, years, tax, insurance, hoa, extra],
  );
  const result = useMemo(() => calculateMortgage(input), [input]);
  const ready = !result.error && principal.trim() !== "";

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
  const whole = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }),
    [locale],
  );
  const report = useMemo(
    () => (ready ? mortgageReport(input, result, currency) : ""),
    [ready, input, result, currency],
  );

  return (
    <ToolShell
      slug={SLUG}
      title={tw(`${SLUG}.title`)}
      icon="House"
      sampleLabel={tw(`${SLUG}.trySample`)}
      resetLabel={tw(`${SLUG}.clear`)}
      onSample={() => {
        setPrincipal(String(DEFAULT_MORTGAGE.principal));
        setRate(String(DEFAULT_MORTGAGE.annualRate));
        setYears(String(DEFAULT_MORTGAGE.years));
        setTax(String(DEFAULT_MORTGAGE.tax));
        setInsurance(String(DEFAULT_MORTGAGE.insurance));
        setHoa(String(DEFAULT_MORTGAGE.hoa));
        setExtra(String(DEFAULT_MORTGAGE.extraMonthly));
      }}
      onReset={() => {
        setPrincipal("");
        setRate("5.5");
        setYears("30");
        setTax("0");
        setInsurance("0");
        setHoa("0");
        setExtra("0");
      }}
      ribbonNote={tw(`${SLUG}.privacyRibbon`)}
      input={
        <ToolPane
          id="mortgage-input-title"
          title={tw(`${SLUG}.inputLabel`)}
          hint={tw(`${SLUG}.inputHint`)}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ToolField label={tw(`${SLUG}.principalLabel`)} htmlFor="mortgage-principal">
              <input
                id="mortgage-principal"
                className={selectClassName}
                value={principal}
                onChange={(event) => setPrincipal(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.principalPlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
            <ToolField label={tw(`${SLUG}.rateLabel`)} htmlFor="mortgage-rate">
              <input
                id="mortgage-rate"
                className={selectClassName}
                value={rate}
                onChange={(event) => setRate(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.ratePlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
            <ToolField label={tw(`${SLUG}.yearsLabel`)} htmlFor="mortgage-years">
              <input
                id="mortgage-years"
                className={selectClassName}
                value={years}
                onChange={(event) => setYears(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.yearsPlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
            <ToolField label={tw(`${SLUG}.extraLabel`)} htmlFor="mortgage-extra">
              <input
                id="mortgage-extra"
                className={selectClassName}
                value={extra}
                onChange={(event) => setExtra(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.extraPlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
            <ToolField label={tw(`${SLUG}.taxLabel`)} htmlFor="mortgage-tax">
              <input
                id="mortgage-tax"
                className={selectClassName}
                value={tax}
                onChange={(event) => setTax(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.taxPlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
            <ToolField label={tw(`${SLUG}.insuranceLabel`)} htmlFor="mortgage-insurance">
              <input
                id="mortgage-insurance"
                className={selectClassName}
                value={insurance}
                onChange={(event) => setInsurance(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.insurancePlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
            <ToolField label={tw(`${SLUG}.hoaLabel`)} htmlFor="mortgage-hoa">
              <input
                id="mortgage-hoa"
                className={selectClassName}
                value={hoa}
                onChange={(event) => setHoa(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.hoaPlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
          </div>
          <div className="mt-4">
            <CurrencySelect
              id="mortgage-currency"
              label={tw(`${SLUG}.currencyLabel`)}
              value={currency}
              onChange={setCurrency}
              className={selectClassName}
            />
          </div>
          <p className="tp-tool-hint !mt-3">{tw(`${SLUG}.formula`)}</p>
        </ToolPane>
      }
      result={
        <ToolPane
          id="mortgage-result-title"
          title={tw(`${SLUG}.outputLabel`)}
          result
          actions={
            <>
              <CopyButton
                text={report}
                label={tw(`${SLUG}.copyLabel`)}
                copiedLabel={tw(`${SLUG}.copiedLabel`)}
              />
              <DownloadButton
                content={report || null}
                fileName="mortgage-report.txt"
                label={tw(`${SLUG}.downloadLabel`)}
                variant="primary"
              />
            </>
          }
        >
          {!ready ? (
            <ToolEmpty
              icon={<House className="h-5 w-5" aria-hidden="true" />}
              title={tw(`${SLUG}.emptyTitle`)}
              hint={result.error || tw(`${SLUG}.emptyHint`)}
            />
          ) : (
            <div className="tp-tool-result !gap-3">
              <HeroValue
                label={tw(`${SLUG}.monthlyTotalLabel`)}
                value={money.format(result.monthlyTotal)}
                note={`${tw(`${SLUG}.piLabel`)}: ${money.format(result.monthlyPi)}`}
              />
              <dl className="tp-tool-stats !mb-0">
                <Stat label={tw(`${SLUG}.taxLabel`)} value={money.format(input.tax)} />
                <Stat label={tw(`${SLUG}.insuranceLabel`)} value={money.format(input.insurance)} />
                <Stat label={tw(`${SLUG}.hoaLabel`)} value={money.format(input.hoa)} />
                <Stat label={tw(`${SLUG}.totalInterestLabel`)} value={money.format(result.totalInterest)} />
                <Stat
                  label={tw(`${SLUG}.payoffLabel`)}
                  value={formatTerm(result.monthsWithExtra)}
                />
                <Stat label={tw(`${SLUG}.interestSavedLabel`)} value={money.format(result.interestSaved)} />
              </dl>

              <p className="tp-tool-hint">{describeExtra(result)}</p>

              <div className="flex flex-col gap-1.5">
                <span className="tp-tool-group-title">{tw(`${SLUG}.tableTitle`)}</span>
                {result.rows.map((row) => (
                  <div key={row.year} className="tp-tool-row">
                    <span>
                      {tw(`${SLUG}.yearLabel`)} {row.year}
                    </span>
                    <span>
                      {money.format(row.balance)} · {whole.format(row.principalPaid)} + {whole.format(row.interestPaid)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
