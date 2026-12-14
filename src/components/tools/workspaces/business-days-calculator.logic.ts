/**
 * Working day counting between two dates.
 *
 * The weekend definition is configurable because a standard Saturday and
 * Sunday weekend is not universal. Holiday dates are listed as ISO day strings
 * and are removed only when they would otherwise have been a working day.
 */

export type WeekendMode = "sat-sun" | "fri-sat";

export interface BusinessDayInput {
  /** Inclusive start date as an ISO day string. */
  start: string;
  /** Inclusive end date as an ISO day string. */
  end: string;
  /** Which two days are treated as the weekend. */
  weekend: WeekendMode;
  /** Holiday dates as ISO day strings. */
  holidays: string[];
  /** Billable hours in one working day. */
  hoursPerDay: number;
}

export const DEFAULT_BUSINESS_DAYS: BusinessDayInput = {
  start: "2026-12-01",
  end: "2026-12-31",
  weekend: "sat-sun",
  holidays: ["2026-12-25"],
  hoursPerDay: 8,
};

export interface BusinessDayResult {
  /** Calendar days between the two dates, inclusive. */
  totalDays: number;
  /** Days on the configured weekend. */
  weekendDays: number;
  /** Working days that fell on a holiday and were removed. */
  holidayDays: number;
  /** Days left after weekends and holidays. */
  workingDays: number;
  /** Working days multiplied by the billable hours per day. */
  billableHours: number;
  /** The names of the two weekend days. */
  weekendLabel: string;
  error: string;
}

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Parses an ISO day string into a UTC date. */
export function parseDay(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(value.trim());
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(date.getTime())) return null;
  if (
    date.getUTCFullYear() !== Number(match[1]) ||
    date.getUTCMonth() !== Number(match[2]) - 1 ||
    date.getUTCDate() !== Number(match[3])
  ) {
    return null;
  }
  return date;
}

/** Formats a date as an ISO day string. */
export function formatDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** True when the day belongs to the configured weekend. */
export function isWeekend(date: Date, weekend: WeekendMode): boolean {
  const day = date.getUTCDay();
  return weekend === "sat-sun" ? day === 0 || day === 6 : day === 5 || day === 6;
}

/** A readable name for the weekend definition. */
export function weekendName(weekend: WeekendMode): string {
  return weekend === "sat-sun" ? "Saturday and Sunday" : "Friday and Saturday";
}

/**
 * Counts the days between two dates, inclusive at both ends.
 */
export function countBusinessDays(input: BusinessDayInput): BusinessDayResult {
  const start = parseDay(input.start);
  const end = parseDay(input.end);
  if (!start || !end) {
    return empty("Enter both dates as a valid YYYY-MM-DD day.");
  }
  if (end.getTime() < start.getTime()) {
    return empty("The end date must be on or after the start date.");
  }
  if (!Number.isFinite(input.hoursPerDay) || input.hoursPerDay < 0) {
    return empty("Billable hours per day must be zero or more.");
  }

  const stamps = new Set<string>();
  for (const day of input.holidays) {
    const parsed = parseDay(day);
    if (parsed) stamps.add(formatDay(parsed));
  }

  let totalDays = 0;
  let weekendDays = 0;
  let holidayDays = 0;
  let workingDays = 0;
  const cursor = new Date(start.getTime());
  while (cursor.getTime() <= end.getTime()) {
    totalDays += 1;
    if (isWeekend(cursor, input.weekend)) {
      weekendDays += 1;
    } else if (stamps.has(formatDay(cursor))) {
      holidayDays += 1;
    } else {
      workingDays += 1;
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return {
    totalDays,
    weekendDays,
    holidayDays,
    workingDays,
    billableHours: workingDays * input.hoursPerDay,
    weekendLabel: weekendName(input.weekend),
    error: "",
  };
}

function empty(error: string): BusinessDayResult {
  return {
    totalDays: 0,
    weekendDays: 0,
    holidayDays: 0,
    workingDays: 0,
    billableHours: 0,
    weekendLabel: "",
    error,
  };
}

/** The weekday name of an ISO day, or an empty string when it is invalid. */
export function dayName(value: string): string {
  const date = parseDay(value);
  return date ? DAY_NAMES[date.getUTCDay()] : "";
}

/** A plain text summary of a working day count. */
export function businessDaysReport(input: BusinessDayInput, result: BusinessDayResult): string {
  if (result.error) return "";
  return [
    `Period: ${input.start} to ${input.end}`,
    `Weekend: ${result.weekendLabel}`,
    `Calendar days: ${result.totalDays}`,
    `Weekend days: ${result.weekendDays}`,
    `Holidays removed: ${result.holidayDays}`,
    `Working days: ${result.workingDays}`,
    `Billable hours: ${result.billableHours} at ${input.hoursPerDay} hours per day`,
  ].join("\n");
}

/** A short note about how the count was made. */
export function describeCount(result: BusinessDayResult): string {
  if (result.error) return "";
  return `${result.totalDays} calendar days contain ${result.weekendDays} weekend days and ${result.holidayDays} holidays, leaving ${result.workingDays} working days.`;
}
