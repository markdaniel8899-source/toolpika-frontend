"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Calculator } from "lucide-react";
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
  DEFAULT_SALARY,
  calculateSalary,
  describeRate,
  salaryReport,
  type SalaryInput,
} from "./salary-hourly-calculator.logic";

const SLUG = "salary-hourly-calculator";

export default function SalaryHourlyCalculator() {
  const tw = useTranslations("tools");
  const locale = useLocale();
  const [annual, setAnnual] = useState("");
  const [hours, setHours] = useState("40");
  const [pto, setPto] = useState("20");
  const [holidays, setHolidays] = useState("8");
  const [currency, setCurrency] = useState<CalculatorCurrency>("USD");

  const input = useMemo<SalaryInput>(
    () => ({
      annual: Number(annual),
      hoursPerWeek: Number(hours),
      ptoDays: Number(pto),
      holidays: Number(holidays),
    }),
    [annual, hours, pto, holidays],
  );
  const result = useMemo(() => calculateSalary(input), [input]);
  const ready = !result.error && annual.trim() !== "";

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
    () => (ready ? salaryReport(input, result, currency) : ""),
    [ready, input, result, currency],
  );

  return (
    <ToolShell
      slug={SLUG}
      title={tw(`${SLUG}.title`)}
      icon="PiggyBank"
      sampleLabel={tw(`${SLUG}.trySample`)}
      resetLabel={tw(`${SLUG}.clear`)}
      onSample={() => {
        setAnnual(String(DEFAULT_SALARY.annual));
        setHours(String(DEFAULT_SALARY.hoursPerWeek));
        setPto(String(DEFAULT_SALARY.ptoDays));
        setHolidays(String(DEFAULT_SALARY.holidays));
      }}
      onReset={() => {
        setAnnual("");
        setHours("40");
        setPto("20");
        setHolidays("8");
      }}
      ribbonNote={tw(`${SLUG}.privacyRibbon`)}
      input={
        <ToolPane
          id="salary-hourly-input-title"
          title={tw(`${SLUG}.inputLabel`)}
          hint={tw(`${SLUG}.inputHint`)}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ToolField label={tw(`${SLUG}.annualLabel`)} htmlFor="salary-annual">
              <input
                id="salary-annual"
                className={selectClassName}
                value={annual}
                onChange={(event) => setAnnual(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.annualPlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
            <ToolField label={tw(`${SLUG}.hoursLabel`)} htmlFor="salary-hours">
              <input
                id="salary-hours"
                className={selectClassName}
                value={hours}
                onChange={(event) => setHours(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.hoursPlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
            <ToolField label={tw(`${SLUG}.ptoLabel`)} htmlFor="salary-pto">
              <input
                id="salary-pto"
                className={selectClassName}
                value={pto}
                onChange={(event) => setPto(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.ptoPlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
            <ToolField label={tw(`${SLUG}.holidaysLabel`)} htmlFor="salary-holidays">
              <input
                id="salary-holidays"
                className={selectClassName}
                value={holidays}
                onChange={(event) => setHolidays(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.holidaysPlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
          </div>
          <div className="mt-4">
            <CurrencySelect
              id="salary-currency"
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
          id="salary-hourly-result-title"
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
                fileName="salary-conversion.txt"
                label={tw(`${SLUG}.downloadLabel`)}
                variant="primary"
              />
            </>
          }
        >
          {!ready ? (
            <ToolEmpty
              icon={<Calculator className="h-5 w-5" aria-hidden="true" />}
              title={tw(`${SLUG}.emptyTitle`)}
              hint={result.error || tw(`${SLUG}.emptyHint`)}
            />
          ) : (
            <div className="tp-tool-result !gap-3">
              <HeroValue
                label={tw(`${SLUG}.paidHourlyLabel`)}
                value={money.format(result.paidHourly)}
                note={describeRate(result)}
              />
              <dl className="tp-tool-stats !mb-0">
                <Stat label={tw(`${SLUG}.monthlyLabel`)} value={money.format(result.monthly)} />
                <Stat label={tw(`${SLUG}.biWeeklyLabel`)} value={money.format(result.biWeekly)} />
                <Stat label={tw(`${SLUG}.weeklyLabel`)} value={money.format(result.weekly)} />
                <Stat label={tw(`${SLUG}.dailyLabel`)} value={money.format(result.daily)} />
                <Stat
                  label={tw(`${SLUG}.unadjustedHourlyLabel`)}
                  value={money.format(result.unadjustedHourly)}
                />
                <Stat label={tw(`${SLUG}.workingDaysLabel`)} value={whole.format(result.workingDays)} />
              </dl>
              <div className="flex flex-col gap-1.5">
                <div className="tp-tool-row">
                  <span>{tw(`${SLUG}.semiMonthlyLabel`)}</span>
                  <span>{money.format(result.semiMonthly)}</span>
                </div>
                <div className="tp-tool-row">
                  <span>{tw(`${SLUG}.hoursWorkedLabel`)}</span>
                  <span>{whole.format(result.hoursWorked)}</span>
                </div>
                <div className="tp-tool-row">
                  <span>{tw(`${SLUG}.leaveDaysLabel`)}</span>
                  <span>{whole.format(result.leaveDays)}</span>
                </div>
              </div>
              <p className="tp-tool-hint">{tw(`${SLUG}.note`)}</p>
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
