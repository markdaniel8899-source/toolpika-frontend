/**
 * Mortgage payment, total cost and extra principal simulation.
 *
 * The monthly principal and interest figure comes from the standard annuity
 * formula. The simulator then walks the loan month by month so an extra
 * payment can be applied directly to the balance, which is how a lender treats
 * it in practice.
 */

export interface MortgageInput {
  /** The amount borrowed. */
  principal: number;
  /** The nominal annual interest rate in percent. */
  annualRate: number;
  /** The loan term in years. */
  years: number;
  /** Monthly property tax. */
  tax: number;
  /** Monthly insurance premium. */
  insurance: number;
  /** Monthly homeowners association fee. */
  hoa: number;
  /** Extra principal paid every month. */
  extraMonthly: number;
}

export const DEFAULT_MORTGAGE: MortgageInput = {
  principal: 300000,
  annualRate: 5.5,
  years: 30,
  tax: 350,
  insurance: 120,
  hoa: 0,
  extraMonthly: 200,
};

export interface AmortizationRow {
  year: number;
  principalPaid: number;
  interestPaid: number;
  balance: number;
}

export interface MortgageResult {
  /** Principal and interest only. */
  monthlyPi: number;
  /** Principal, interest, tax, insurance and fees. */
  monthlyTotal: number;
  totalInterest: number;
  totalPaid: number;
  /** Months needed when the extra payment is applied. */
  monthsWithExtra: number;
  /** Interest paid with the extra payment. */
  interestWithExtra: number;
  /** Months saved by the extra payment. */
  monthsSaved: number;
  /** Interest saved by the extra payment. */
  interestSaved: number;
  months: number;
  monthlyRate: number;
  rows: AmortizationRow[];
  error: string;
}

/**
 * Works out the monthly payment and the effect of paying extra principal.
 */
export function calculateMortgage(input: MortgageInput): MortgageResult {
  const { principal, annualRate, years, tax, insurance, hoa, extraMonthly } = input;
  if (![principal, annualRate, years, tax, insurance, hoa, extraMonthly].every(Number.isFinite)) {
    return empty("Enter a number in every field.");
  }
  if (principal <= 0) return empty("The loan amount must be greater than zero.");
  if (annualRate < 0) return empty("The interest rate cannot be negative.");
  if (years <= 0) return empty("The term must be greater than zero.");
  if (tax < 0 || insurance < 0 || hoa < 0 || extraMonthly < 0) {
    return empty("Monthly costs and extra payments cannot be negative.");
  }

  const months = Math.round(years * 12);
  const monthlyRate = annualRate / 100 / 12;
  const monthlyPi = payment(principal, monthlyRate, months);
  const extra = Math.max(0, extraMonthly);

  const baseline = simulate(principal, monthlyRate, monthlyPi, 0, months);
  const withExtra = simulate(principal, monthlyRate, monthlyPi, extra, months);

  return {
    monthlyPi,
    monthlyTotal: monthlyPi + tax + insurance + hoa,
    totalInterest: baseline.interest,
    totalPaid: principal + baseline.interest + (tax + insurance + hoa) * months,
    monthsWithExtra: withExtra.months,
    interestWithExtra: withExtra.interest,
    monthsSaved: baseline.months - withExtra.months,
    interestSaved: baseline.interest - withExtra.interest,
    months,
    monthlyRate,
    rows: withExtra.rows.map((row) => ({ ...row })),
    error: "",
  };
}

function empty(error: string): MortgageResult {
  return {
    monthlyPi: 0,
    monthlyTotal: 0,
    totalInterest: 0,
    totalPaid: 0,
    monthsWithExtra: 0,
    interestWithExtra: 0,
    monthsSaved: 0,
    interestSaved: 0,
    months: 0,
    monthlyRate: 0,
    rows: [],
    error,
  };
}

/** The standard annuity payment formula. */
export function payment(principal: number, monthlyRate: number, months: number): number {
  if (monthlyRate === 0) return principal / months;
  const factor = (1 + monthlyRate) ** months;
  return (principal * monthlyRate * factor) / (factor - 1);
}

interface Simulation {
  months: number;
  interest: number;
  rows: AmortizationRow[];
}

/**
 * Walks a loan month by month and records a yearly summary.
 *
 * A cap of 1200 months keeps a zero or tiny payment from looping forever.
 */
function simulate(
  principal: number,
  monthlyRate: number,
  monthlyPayment: number,
  extraMonthly: number,
  cap: number,
): Simulation {
  let balance = principal;
  let interest = 0;
  let month = 0;
  const rows: AmortizationRow[] = [];
  let yearPrincipal = 0;
  let yearInterest = 0;

  while (balance > 0.01 && month < cap) {
    const due = monthlyPayment + extraMonthly;
    if (due <= monthlyRate * balance && monthlyRate > 0) {
      // The payment cannot even cover the interest, so the loan never ends.
      break;
    }
    const interestPart = balance * monthlyRate;
    const principalPart = Math.min(due - interestPart, balance);
    balance -= principalPart;
    interest += interestPart;
    yearPrincipal += principalPart;
    yearInterest += interestPart;
    month += 1;
    if (month % 12 === 0 || balance <= 0.01) {
      rows.push({
        year: Math.ceil(month / 12),
        principalPaid: yearPrincipal,
        interestPaid: yearInterest,
        balance: Math.max(0, balance),
      });
      yearPrincipal = 0;
      yearInterest = 0;
    }
  }

  return { months: month, interest, rows };
}

/** Formats a number of months as years and months. */
export function formatTerm(months: number): string {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${months} months`;
  if (rest === 0) return `${years} years`;
  return `${years} years ${rest} months`;
}

/** A plain text summary of a mortgage calculation. */
export function mortgageReport(input: MortgageInput, result: MortgageResult, currency: string): string {
  if (result.error) return "";
  const money = (value: number) => `${currency} ${value.toFixed(2)}`;
  return [
    `Loan amount: ${money(input.principal)}`,
    `Interest rate: ${input.annualRate.toFixed(2)} percent`,
    `Term: ${input.years} years`,
    `Principal and interest: ${money(result.monthlyPi)} per month`,
    `Tax, insurance and fees: ${money(input.tax + input.insurance + input.hoa)} per month`,
    `Total monthly payment: ${money(result.monthlyTotal)}`,
    `Total interest without extra: ${money(result.totalInterest)}`,
    `Extra principal each month: ${money(input.extraMonthly)}`,
    `Paid off in: ${formatTerm(result.monthsWithExtra)}`,
    `Months saved: ${result.monthsSaved}`,
    `Interest saved: ${money(result.interestSaved)}`,
    "",
    "Yearly amortization",
    ...result.rows.map((row) =>
      `Year ${row.year}: principal ${money(row.principalPaid)}, interest ${money(row.interestPaid)}, balance ${money(row.balance)}`,
    ),
  ].join("\n");
}

/** A short note about what the extra payment changes. */
export function describeExtra(result: MortgageResult): string {
  if (result.error) return "";
  if (result.monthsSaved <= 0) {
    return "No extra payment was entered, so the loan runs for its full term.";
  }
  return `Paying extra each month clears the loan ${formatTerm(result.monthsSaved)} early and saves interest over the life of the mortgage.`;
}
