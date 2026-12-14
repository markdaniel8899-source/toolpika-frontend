"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarDays } from "lucide-react";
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
  numericInput,
  selectClassName,
} from "@/components/tools/workspace-ui";
import { SegmentedControl } from "@/components/tools/workspace-ui";
import {
  DEFAULT_BUSINESS_DAYS,
  businessDaysReport,
  countBusinessDays,
  dayName,
  describeCount,
  type BusinessDayInput,
  type WeekendMode,
} from "./business-days-calculator.logic";

const SLUG = "business-days-calculator";

export default function BusinessDaysCalculator() {
  const tw = useTranslations("tools");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [weekend, setWeekend] = useState<WeekendMode>("sat-sun");
  const [holidays, setHolidays] = useState("");
  const [hoursPerDay, setHoursPerDay] = useState("8");

  const holidayList = useMemo(
    () =>
      holidays
        .split(/\r?\n/u)
        .map((line) => line.trim())
        .filter(Boolean),
    [holidays],
  );
  const input = useMemo<BusinessDayInput>(
    () => ({
      start,
      end,
      weekend,
      holidays: holidayList,
      hoursPerDay: Number(hoursPerDay),
    }),
    [start, end, weekend, holidayList, hoursPerDay],
  );
  const result = useMemo(() => countBusinessDays(input), [input]);
  const ready = !result.error && start.trim() !== "" && end.trim() !== "";
  const report = useMemo(
    () => (ready ? businessDaysReport(input, result) : ""),
    [ready, input, result],
  );

  return (
    <ToolShell
      slug={SLUG}
      title={tw(`${SLUG}.title`)}
      icon="CalendarDays"
      sampleLabel={tw(`${SLUG}.trySample`)}
      resetLabel={tw(`${SLUG}.clear`)}
      onSample={() => {
        setStart(DEFAULT_BUSINESS_DAYS.start);
        setEnd(DEFAULT_BUSINESS_DAYS.end);
        setWeekend("sat-sun");
        setHolidays(DEFAULT_BUSINESS_DAYS.holidays.join("\n"));
        setHoursPerDay(String(DEFAULT_BUSINESS_DAYS.hoursPerDay));
      }}
      onReset={() => {
        setStart("");
        setEnd("");
        setWeekend("sat-sun");
        setHolidays("");
        setHoursPerDay("8");
      }}
      ribbonNote={tw(`${SLUG}.privacyRibbon`)}
      input={
        <ToolPane
          id="business-days-input-title"
          title={tw(`${SLUG}.inputLabel`)}
          hint={tw(`${SLUG}.inputHint`)}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ToolField label={tw(`${SLUG}.startLabel`)} htmlFor="business-start">
              <input
                id="business-start"
                type="date"
                className={selectClassName}
                value={start}
                onChange={(event) => setStart(event.target.value)}
              />
            </ToolField>
            <ToolField label={tw(`${SLUG}.endLabel`)} htmlFor="business-end">
              <input
                id="business-end"
                type="date"
                className={selectClassName}
                value={end}
                onChange={(event) => setEnd(event.target.value)}
              />
            </ToolField>
          </div>

          <div className="mt-4">
            <span className="tp-tool-group-title">{tw(`${SLUG}.weekendLabel`)}</span>
            <SegmentedControl<WeekendMode>
              label={tw(`${SLUG}.weekendLabel`)}
              value={weekend}
              options={[
                { value: "sat-sun", label: tw(`${SLUG}.weekendSatSun`) },
                { value: "fri-sat", label: tw(`${SLUG}.weekendFriSat`) },
              ]}
              onChange={setWeekend}
            />
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ToolField label={tw(`${SLUG}.hoursLabel`)} htmlFor="business-hours">
              <input
                id="business-hours"
                className={selectClassName}
                value={hoursPerDay}
                onChange={(event) => setHoursPerDay(numericInput(event.target.value))}
                placeholder={tw(`${SLUG}.hoursPlaceholder`)}
                inputMode="decimal"
                dir="ltr"
              />
            </ToolField>
            <ToolField label={tw(`${SLUG}.inclusiveLabel`)}>
              <div className="tp-tool-highlight">{tw(`${SLUG}.inclusiveHint`)}</div>
            </ToolField>
          </div>

          <div className="mt-4">
            <label className="tp-tool-label" htmlFor="business-holidays">
              {tw(`${SLUG}.holidaysLabel`)}
            </label>
            <textarea
              id="business-holidays"
              value={holidays}
              onChange={(event) => setHolidays(event.target.value)}
              aria-label={tw(`${SLUG}.holidaysLabel`)}
              placeholder={tw(`${SLUG}.holidaysPlaceholder`)}
              spellCheck={false}
              dir="ltr"
              rows={6}
              className="tp-tool-editor scrollbar-thin !mt-1 !min-h-[130px]"
            />
            <p className="tp-tool-hint !mt-1.5">{tw(`${SLUG}.holidaysHint`)}</p>
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="business-days-result-title"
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
                fileName="business-days-report.txt"
                label={tw(`${SLUG}.downloadLabel`)}
                variant="primary"
              />
            </>
          }
        >
          {!ready ? (
            <ToolEmpty
              icon={<CalendarDays className="h-5 w-5" aria-hidden="true" />}
              title={tw(`${SLUG}.emptyTitle`)}
              hint={result.error || tw(`${SLUG}.emptyHint`)}
            />
          ) : (
            <div className="tp-tool-result !gap-3">
              <HeroValue
                label={tw(`${SLUG}.workingDaysLabel`)}
                value={String(result.workingDays)}
                note={describeCount(result)}
              />
              <dl className="tp-tool-stats !mb-0">
                <Stat label={tw(`${SLUG}.totalDaysLabel`)} value={result.totalDays} />
                <Stat label={tw(`${SLUG}.weekendDaysLabel`)} value={result.weekendDays} />
                <Stat label={tw(`${SLUG}.holidayDaysLabel`)} value={result.holidayDays} />
                <Stat label={tw(`${SLUG}.billableHoursLabel`)} value={result.billableHours} />
              </dl>
              <div className="flex flex-wrap gap-2">
                <ToolBadge tone="accent">{result.weekendLabel}</ToolBadge>
                <ToolBadge tone="neutral">
                  {dayName(start)} to {dayName(end)}
                </ToolBadge>
              </div>
              <p className="tp-tool-hint">{tw(`${SLUG}.note`)}</p>
            </div>
          )}
        </ToolPane>
      }
    />
  );
}
