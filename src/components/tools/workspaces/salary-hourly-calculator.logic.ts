/**
 * Salary and hourly rate conversions.
 *
 * The unadjusted hourly rate assumes every week of the year is worked. The
 * paid hourly rate removes paid time off and holidays from the hours actually
 * worked, which is the number that matters when comparing a salary with a
 * contract rate.
 */

export interface SalaryInput {
  /** Gross annual salary in the chosen currency. */
  annual: number;
  /** Hours worked in a normal week. */
  hoursPerWeek: number;
  /** Paid time off days in a year. */
  ptoDays: number;
  /** Paid public holidays in a year. */
  holidays: number;
}

export const DEFAULT_SALARY: SalaryInput = {
  annual: 72000,
  hoursPerWeek: 40,
  ptoDays: 20,
  holidays: 8,
};

/** Standard working days in a year before any leave is removed. */
export const BASE_WORKING_DAYS = 260;

export interface SalaryResult {
  monthly: number;
  semiMonthly: number;
  biWeekly: number;
  weekly: number;
  daily: number;
  unadjustedHourly: number;
  paidHourly: number;
  workingDays: number;
  weeksWorked: number;
  hoursWorked: number;
  leaveDays: number;
  error: string;
}

/**
 * Converts an annual salary into every common pay period.
 */
export function calculateSalary(input: SalaryInput): SalaryResult {
  const { annual, hoursPerWeek, ptoDays, holidays } = input;
  if (![annual, hoursPerWeek, ptoDays, holidays].every(Number.isFinite)) {
    return emptyResult("Enter a number in every field.");
  }
  if (annual <= 0 || hoursPerWeek <= 0) {
    return emptyResult("The salary and hours per week must be greater than zero.");
  }
  if (ptoDays < 0 || holidays < 0) {
    return emptyResult("Leave and holidays cannot be negative.");
  }

  const leaveDays = ptoDays + holidays;
  const workingDays = Math.max(1, BASE_WORKING_DAYS - leaveDays);
  const weeksWorked = workingDays / 5;
  const hoursWorked = weeksWorked * hoursPerWeek;

  return {
    monthly: annual / 12,
    semiMonthly: annual / 24,
    biWeekly: annual / 26,
    weekly: annual / 52,
    daily: annual / workingDays,
    unadjustedHourly: annual / (hoursPerWeek * 52),
    paidHourly: annual / hoursWorked,
    workingDays,
    weeksWorked,
    hoursWorked,
    leaveDays,
    error: "",
  };
}

function emptyResult(error: string): SalaryResult {
  return {
    monthly: 0,
    semiMonthly: 0,
    biWeekly: 0,
    weekly: 0,
    daily: 0,
    unadjustedHourly: 0,
    paidHourly: 0,
    workingDays: 0,
    weeksWorked: 0,
    hoursWorked: 0,
    leaveDays: 0,
    error,
  };
}

/** The percentage difference between the paid and unadjusted hourly rates. */
export function hourlyDifference(result: SalaryResult): number {
  if (result.unadjustedHourly <= 0) return 0;
  return ((result.paidHourly - result.unadjustedHourly) / result.unadjustedHourly) * 100;
}

/** A plain text summary of a salary conversion. */
export function salaryReport(input: SalaryInput, result: SalaryResult, currency: string): string {
  if (result.error) return "";
  const money = (value: number) => `${currency} ${value.toFixed(2)}`;
  return [
    `Annual salary: ${money(input.annual)}`,
    `Monthly: ${money(result.monthly)}`,
    `Semi monthly: ${money(result.semiMonthly)}`,
    `Bi weekly: ${money(result.biWeekly)}`,
    `Weekly: ${money(result.weekly)}`,
    `Daily: ${money(result.daily)}`,
    `Hourly, 52 weeks: ${money(result.unadjustedHourly)}`,
    `Hourly, ${Math.round(result.workingDays)} working days: ${money(result.paidHourly)}`,
    `Working days: ${Math.round(result.workingDays)}`,
    `Paid leave and holidays: ${Math.round(result.leaveDays)} days`,
    `Hours worked per year: ${Math.round(result.hoursWorked)}`,
    `Hourly rate difference: ${hourlyDifference(result).toFixed(1)} percent`,
  ].join("\n");
}

/** A note explaining why the two hourly rates differ. */
export function describeRate(result: SalaryResult): string {
  if (result.error) return "";
  const difference = hourlyDifference(result);
  return `${Math.round(result.leaveDays)} paid days are removed from the year, so the paid hourly rate is ${difference.toFixed(1)} percent above the simple 52 week rate.`;
}
