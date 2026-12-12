/**
 * Pure landed-cost arithmetic for one international shipment. No DOM, React
 * or locale formatting, and no currency assumptions: every value is a number
 * in the same unnamed unit the caller entered.
 */

export type LandedErrorCode =
  | "INVALID_NUMBER"
  | "NEGATIVE_VALUE"
  | "ZERO_UNITS"
  | "ZERO_PRICE"
  | "TAX_RANGE";

/** Neutral starting values for the Try sample action, never a recommendation. */
export const DEFAULTS = {
  units: "500",
  productValue: "20000",
  freight: "1500",
  insurance: "300",
  dutyPercent: "7.5",
  taxPercent: "20",
  sellingPricePerUnit: "65",
} as const;

export interface LandedCostInput {
  units: string;
  productValue: string;
  freight: string;
  insurance: string;
  dutyPercent: string;
  taxPercent: string;
  sellingPricePerUnit: string;
}

export interface LandedCostResult {
  customsDuty: number;
  freightPerUnit: number;
  insurancePerUnit: number;
  taxBase: number;
  importTax: number;
  totalLandedCost: number;
  landedUnitCost: number;
  totalRevenue: number;
  netProfit: number;
  netMarginPercent: number;
  error?: { code: LandedErrorCode };
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function fail(code: LandedErrorCode): LandedCostResult {
  return {
    customsDuty: 0,
    freightPerUnit: 0,
    insurancePerUnit: 0,
    taxBase: 0,
    importTax: 0,
    totalLandedCost: 0,
    landedUnitCost: 0,
    totalRevenue: 0,
    netProfit: 0,
    netMarginPercent: 0,
    error: { code },
  };
}

function parse(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

/**
 * Customs duty is applied to the product value. Import tax is applied to the
 * duty paid value plus freight and insurance, the usual customs base. The
 * landed total divided by units is the break-even unit cost before sales
 * overheads, and the net margin compares that total with sales revenue.
 */
export function calculateLandedCost(input: LandedCostInput): LandedCostResult {
  const units = parse(input.units);
  const productValue = parse(input.productValue);
  const freight = parse(input.freight);
  const insurance = parse(input.insurance);
  const dutyPercent = parse(input.dutyPercent);
  const taxPercent = parse(input.taxPercent);
  const sellingPricePerUnit = parse(input.sellingPricePerUnit);

  const values = [units, productValue, freight, insurance, dutyPercent, taxPercent, sellingPricePerUnit];
  if (values.some((value) => value === null)) return fail("INVALID_NUMBER");
  if (values.some((value) => (value as number) < 0)) return fail("NEGATIVE_VALUE");
  if (units === 0) return fail("ZERO_UNITS");
  if (sellingPricePerUnit === 0) return fail("ZERO_PRICE");
  if (dutyPercent === null || dutyPercent >= 100 || taxPercent === null || taxPercent >= 100) {
    return fail("TAX_RANGE");
  }

  const safeUnits = units as number;
  const safeProductValue = productValue as number;
  const safeFreight = freight as number;
  const safeInsurance = insurance as number;
  const safePrice = sellingPricePerUnit as number;

  const customsDuty = round2(safeProductValue * (dutyPercent / 100));
  const taxBase = round2(safeProductValue + customsDuty + safeFreight + safeInsurance);
  const importTax = round2(taxBase * ((taxPercent as number) / 100));
  const totalLandedCost = round2(taxBase + importTax);
  const totalRevenue = round2(safePrice * safeUnits);
  const netProfit = round2(totalRevenue - totalLandedCost);

  return {
    customsDuty,
    freightPerUnit: round2(safeFreight / safeUnits),
    insurancePerUnit: round2(safeInsurance / safeUnits),
    taxBase,
    importTax,
    totalLandedCost,
    landedUnitCost: round2(totalLandedCost / safeUnits),
    totalRevenue,
    netProfit,
    netMarginPercent: round2((netProfit / totalRevenue) * 100),
  };
}
