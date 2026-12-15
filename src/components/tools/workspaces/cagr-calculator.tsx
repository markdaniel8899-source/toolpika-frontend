"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { TrendingUp } from "lucide-react";
import {
  CopyButton,
  DownloadButton,
  HeroValue,
  Stat,
  ToolBadge,
  ToolEmpty,
  ToolField,
  ToolPane,
  ToolShell,
  CALCULATOR_CURRENCIES,
  numericInput,
  selectClassName,
  type CalculatorCurrency,
} from "@/components/tools/workspace-ui";
import { ProtoSelect } from "@/components/tools/proto-calculator-card";
import {
  DEFAULT_CAGR,
  calculateCagr,
  cagrReport,
  describeReal,
  type CagrInput,
} from "./cagr-calculator.logic";

const SLUG = "cagr-calculator";

export default function CagrCalculator() {
  const tw = useTranslations("tools");
  const locale = useLocale();
  const [initial, setInitial] = useState("");
  const [finalValue, setFinalValue] = useState("");
  const [years, setYears] = useState("");
  const [inflation, setInflation] = useState("");
  const [showReal, setShowReal] = useState(true);
  const [currency, setCurrency] = useState<CalculatorCurrency>("USD");

  const input = useMemo<CagrInput>(
    () => ({
      initial: Number(initial),
      final: Number(finalValue),
      years: Number(years),
      inflation: Number(inflation),
    }),
    [initial, finalValue, years, inflation],
  );
  const result = useMemo(() => calculateCagr(input), [input]);
  const ready = !result.error && initial.trim() !== "" && finalValue.trim() !== "";

  const money = useMemo(
    () =>
      new Intl.NumberFormat(locale, {
        style: "currency",
        currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }),
    [locale, currency],
  );
  const ratio = useMemo(
    () => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [locale],
  );
  const report = useMemo(
    () => (ready ? cagrReport(input, result, currency) : ""),
    [ready, input, result, currency],
  );

  return (
    <ToolShell optionsAbove
      slug={SLUG}
      title={tw(`${SLUG}.title`)}
      icon="TrendingUp"
      sampleLabel={tw(`${SLUG}.trySample`)}
      resetLabel={tw(`${SLUG}.clear`)}
      onSample={() => {
        setInitial(String(DEFAULT_CAGR.initial));
        setFinalValue(String(DEFAULT_CAGR.final));
        setYears(String(DEFAULT_CAGR.years));
        setInflation(String(DEFAULT_CAGR.inflation));
        setShowReal(true);
      }}
      onReset={() => {
        setInitial("");
        setFinalValue("");
        setYears("");
        setInflation("");
        setShowReal(false);
      }}
      ribbonNote={tw(`${SLUG}.privacyRibbon`)}
      input={
        <ToolPane
          id="cagr-input-title"
          title={tw(`${SLUG}.inputLabel`)}

        >
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <ToolField label={tw(`${SLUG}.initialLabel`)} htmlFor="cagr-initial" hint={tw(`${SLUG}.initialHint`)}>
              <input
                id="cagr-initial"
                className={selectClassName}
                value={initial}
                onChange={(event) => setInitial(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.initialPlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
            <ToolField label={tw(`${SLUG}.finalLabel`)} htmlFor="cagr-final" hint={tw(`${SLUG}.finalHint`)}>
              <input
                id="cagr-final"
                className={selectClassName}
                value={finalValue}
                onChange={(event) => setFinalValue(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.finalPlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
            <ToolField label={tw(`${SLUG}.yearsLabel`)} htmlFor="cagr-years" hint={tw(`${SLUG}.yearsHint`)}>
              <input
                id="cagr-years"
                className={selectClassName}
                value={years}
                onChange={(event) => setYears(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.yearsPlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
            <ToolField label={tw(`${SLUG}.inflationLabel`)} htmlFor="cagr-inflation" hint={tw(`${SLUG}.inflationHint`)}>
              <input
                id="cagr-inflation"
                className={selectClassName}
                value={inflation}
                onChange={(event) => setInflation(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.inflationPlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
          </div>
          <div className="mt-3 grid grid-cols-1 items-end gap-2 sm:grid-cols-2">
            <div>
              <span className="tp-tool-label">{tw(`${SLUG}.currencyLabel`)}</span>
              <ProtoSelect
                placement="up"
                id="cagr-currency"
                value={currency}
                options={CALCULATOR_CURRENCIES.map((code) => ({ value: code, label: code }))}
                onChange={(value) => setCurrency(value as CalculatorCurrency)}
              />
            </div>
            <label className="tp-tool-check" htmlFor="cagr-real">
              <input
                id="cagr-real"
                type="checkbox"
                checked={showReal}
                onChange={(event) => setShowReal(event.target.checked)}
              />
              <span>{tw(`${SLUG}.showRealLabel`)}</span>
            </label>
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="cagr-result-title"
          title={tw(`${SLUG}.outputLabel`)}
          result
        >
          {!ready ? (
            <ToolEmpty
              icon={<TrendingUp className="h-5 w-5" aria-hidden="true" />}
              title={tw(`${SLUG}.emptyTitle`)}
              hint={result.error || tw(`${SLUG}.emptyHint`)}
            />
          ) : (
            <div className="tp-tool-result !gap-2">
              <HeroValue
                label={tw(`${SLUG}.cagrLabel`)}
                value={`${ratio.format(result.cagr)}%`}
                note={`${money.format(input.initial)} to ${money.format(input.final)} over ${input.years} years`}
              />
              <dl className="tp-tool-stats !mb-0">
                <Stat label={tw(`${SLUG}.totalReturnLabel`)} value={`${ratio.format(result.totalReturn)}%`} />
                <Stat label={tw(`${SLUG}.growthMultipleLabel`)} value={`${ratio.format(input.final / input.initial)}x`} />
                {showReal ? (
                  <>
                    <Stat label={tw(`${SLUG}.realCagrLabel`)} value={`${ratio.format(result.realCagr)}%`} />
                    <Stat
                      label={tw(`${SLUG}.realTotalLabel`)}
                      value={`${ratio.format(result.realTotalReturn)}%`}
                    />
                  </>
                ) : null}
              </dl>

              {showReal ? (
                <div className="flex flex-wrap gap-2">
                  <ToolBadge tone="accent">
                    {tw(`${SLUG}.inflationLabel`)}: {ratio.format(input.inflation)}%
                  </ToolBadge>
                  <ToolBadge tone="neutral">
                    {tw(`${SLUG}.cumulativeInflationLabel`)}: {ratio.format(result.cumulativeInflation)}%
                  </ToolBadge>
                </div>
              ) : null}

              <div className="flex flex-col gap-1.5">
                <span className="tp-tool-group-title">{tw(`${SLUG}.tableTitle`)}</span>
                <div className="tp-tool-row">
                  <span>{tw(`${SLUG}.yearLabel`)} 0</span>
                  <span>{money.format(input.initial)}</span>
                </div>
                {result.rows.map((row) => (
                  <div key={row.year} className="tp-tool-row">
                    <span>
                      {tw(`${SLUG}.yearLabel`)} {row.year} · {ratio.format(row.percent)}%
                    </span>
                    <span>
                      {money.format(row.value)} ({money.format(row.gain)})
                    </span>
                  </div>
                ))}
              </div>

              <div className="tp-tool-export-actions">
                <CopyButton
                  text={report}
                  label={tw(`${SLUG}.copyLabel`)}
                  copiedLabel={tw(`${SLUG}.copiedLabel`)}
                />
                <DownloadButton
                  content={report || null}
                  fileName="cagr-report.txt"
                  label={tw(`${SLUG}.downloadLabel`)}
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
