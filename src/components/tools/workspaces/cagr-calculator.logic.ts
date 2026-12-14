/**
 * Compound annual growth rate and real return.
 *
 * CAGR smooths a growth story into one annual percentage. It is not the
 * average of the yearly percentages, but the single rate that compounds the
 * starting value into the ending value over the same number of years.
 */

export interface CagrInput {
  /** The value at the start of the period. */
  initial: number;
  /** The value at the end of the period. */
  final: number;
  /** The number of years between the two values. */
  years: number;
  /** Annual inflation rate for the real return toggle. */
  inflation: number;
}

export const DEFAULT_CAGR: CagrInput = {
  initial: 10000,
  final: 18000,
  years: 6,
  inflation: 2.5,
};

export interface YearRow {
  year: number;
  value: number;
  gain: number;
  percent: number;
}

export interface CagrResult {
  /** Annualised growth in percent. */
  cagr: number;
  /** Total growth over the whole period in percent. */
  totalReturn: number;
  /** Inflation adjusted annual growth in percent. */
  realCagr: number;
  /** Cumulative inflation over the period in percent. */
  cumulativeInflation: number;
  /** Cumulative growth after inflation in percent. */
  realTotalReturn: number;
  rows: YearRow[];
  error: string;
}

/**
 * Works out the annualised growth, the total return and the yearly path.
 */
export function calculateCagr(input: CagrInput): CagrResult {
  const { initial, final, years, inflation } = input;
  if (![initial, final, years, inflation].every(Number.isFinite)) {
    return empty("Enter a number in every field.");
  }
  if (initial <= 0) return empty("The starting value must be greater than zero.");
  if (final < 0) return empty("The ending value cannot be negative.");
  if (years <= 0) return empty("The number of years must be greater than zero.");
  if (inflation < 0) return empty("Inflation cannot be negative.");

  const totalReturn = ((final - initial) / initial) * 100;
  const cagr = ((final / initial) ** (1 / years) - 1) * 100;
  const cumulativeInflation = ((1 + inflation / 100) ** years - 1) * 100;
  const realCagr = ((1 + cagr / 100) / (1 + inflation / 100) - 1) * 100;
  const realTotalReturn = ((final / initial) / (1 + inflation / 100) ** years - 1) * 100;

  return {
    cagr,
    totalReturn,
    realCagr,
    cumulativeInflation,
    realTotalReturn,
    rows: compoundingTable(initial, cagr, years),
    error: "",
  };
}

function empty(error: string): CagrResult {
  return {
    cagr: 0,
    totalReturn: 0,
    realCagr: 0,
    cumulativeInflation: 0,
    realTotalReturn: 0,
    rows: [],
    error,
  };
}

/**
 * Rebuilds the year by year value using a constant annual growth rate.
 */
export function compoundingTable(initial: number, cagr: number, years: number): YearRow[] {
  const rows: YearRow[] = [];
  const rate = 1 + cagr / 100;
  let previous = initial;
  for (let year = 1; year <= Math.floor(years); year += 1) {
    const value = initial * rate ** year;
    rows.push({
      year,
      value,
      gain: value - previous,
      percent: previous > 0 ? ((value - previous) / previous) * 100 : 0,
    });
    previous = value;
  }
  return rows;
}

/** Rounds a percentage to two decimal places for display. */
export function percent(value: number): string {
  return `${value.toFixed(2)}%`;
}

/** A plain text summary of a CAGR calculation. */
export function cagrReport(input: CagrInput, result: CagrResult, currency: string): string {
  if (result.error) return "";
  const money = (value: number) => `${currency} ${value.toFixed(2)}`;
  return [
    `Starting value: ${money(input.initial)}`,
    `Ending value: ${money(input.final)}`,
    `Years: ${input.years}`,
    `Total return: ${percent(result.totalReturn)}`,
    `Compound annual growth rate: ${percent(result.cagr)}`,
    `Inflation: ${percent(input.inflation)} per year`,
    `Real annual growth: ${percent(result.realCagr)}`,
    `Real total return: ${percent(result.realTotalReturn)}`,
    "",
    "Yearly compounding",
    ...result.rows.map((row) => `Year ${row.year}: ${money(row.value)} (${money(row.gain)} gain)`),
  ].join("\n");
}

/** A short explanation of the difference between nominal and real growth. */
export function describeReal(result: CagrResult, inflation: number): string {
  if (result.error) return "";
  return `Prices rose ${result.cumulativeInflation.toFixed(1)} percent over the period, so a nominal gain of ${result.cagr.toFixed(2)} percent a year becomes ${result.realCagr.toFixed(2)} percent after inflation.`;
}
