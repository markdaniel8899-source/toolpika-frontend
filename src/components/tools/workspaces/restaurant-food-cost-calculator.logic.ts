/**
 * Pure restaurant food-cost arithmetic. No DOM, React or locale formatting.
 * Every quantity is a plain number, so the caller stays currency neutral.
 */

export type FoodCostErrorCode =
  | "NO_INGREDIENTS"
  | "INVALID_NUMBER"
  | "ZERO_PORTIONS"
  | "ZERO_PRICE"
  | "TARGET_RANGE";

/** Neutral starting values for the Try sample action, never a recommendation. */
export const DEFAULTS = {
  portions: "4",
  menuPrice: "18",
  targetFoodCostPercent: "28",
  ingredients: [
    { id: "sample-1", name: "Chicken breast", quantity: "1.2", unitCost: "6.5" },
    { id: "sample-2", name: "Rice", quantity: "0.9", unitCost: "1.8" },
    { id: "sample-3", name: "Vegetables", quantity: "0.6", unitCost: "2.4" },
    { id: "sample-4", name: "Sauce", quantity: "0.25", unitCost: "3.2" },
  ],
} as const;

export interface FoodCostIngredient {
  id: string;
  name: string;
  quantity: string;
  unitCost: string;
}

export interface FoodCostInput {
  portions: string;
  menuPrice: string;
  targetFoodCostPercent: string;
  ingredients: Pick<FoodCostIngredient, "name" | "quantity" | "unitCost">[];
}

export interface FoodCostResult {
  recipeCost: number;
  costPerPortion: number;
  foodCostPercent: number;
  grossMargin: number;
  grossMarginPercent: number;
  recommendedPrice: number;
  priceGap: number;
  ingredientCount: number;
  error?: { code: FoodCostErrorCode };
}

export interface IngredientLine {
  name: string;
  quantity: number;
  unitCost: number;
  lineCost: number;
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function fail(code: FoodCostErrorCode): FoodCostResult {
  return {
    recipeCost: 0,
    costPerPortion: 0,
    foodCostPercent: 0,
    grossMargin: 0,
    grossMarginPercent: 0,
    recommendedPrice: 0,
    priceGap: 0,
    ingredientCount: 0,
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
 * Each row is quantity multiplied by unit cost. A blank row is ignored, but a
 * half-filled row is an error. Portions divide the batch cost into one plate.
 * Recommended price is the price at which the chosen food cost target is met.
 */
export function calculateFoodCost(input: FoodCostInput): FoodCostResult {
  const portions = parse(input.portions);
  const menuPrice = parse(input.menuPrice);
  const target = parse(input.targetFoodCostPercent);

  if (
    portions === null || menuPrice === null || target === null ||
    portions < 0 || menuPrice < 0 || target < 0
  ) {
    return fail("INVALID_NUMBER");
  }
  if (portions === 0) return fail("ZERO_PORTIONS");
  if (menuPrice === 0) return fail("ZERO_PRICE");
  if (target === 0 || target >= 100) return fail("TARGET_RANGE");

  const lines: IngredientLine[] = [];
  for (const row of input.ingredients) {
    const hasQuantity = row.quantity.trim() !== "";
    const hasCost = row.unitCost.trim() !== "";
    if (!hasQuantity && !hasCost) continue;

    const quantity = parse(row.quantity);
    const unitCost = parse(row.unitCost);
    if (quantity === null || unitCost === null || quantity < 0 || unitCost < 0) {
      return fail("INVALID_NUMBER");
    }
    lines.push({
      name: row.name.trim(),
      quantity,
      unitCost,
      lineCost: round2(quantity * unitCost),
    });
  }

  if (lines.length === 0) return fail("NO_INGREDIENTS");

  const recipeCost = round2(lines.reduce((sum, line) => sum + line.lineCost, 0));
  const costPerPortion = round2(recipeCost / portions);
  const foodCostPercent = round2((costPerPortion / menuPrice) * 100);
  const grossMargin = round2(menuPrice - costPerPortion);
  const grossMarginPercent = round2((grossMargin / menuPrice) * 100);
  const recommendedPrice = round2(costPerPortion / (target / 100));
  const priceGap = round2(recommendedPrice - menuPrice);

  return {
    recipeCost,
    costPerPortion,
    foodCostPercent,
    grossMargin,
    grossMarginPercent,
    recommendedPrice,
    priceGap,
    ingredientCount: lines.length,
  };
}

/** Line items for the report, with the same rounding as the main result. */
export function foodCostLines(input: FoodCostInput): IngredientLine[] {
  const lines: IngredientLine[] = [];
  for (const row of input.ingredients) {
    if (row.quantity.trim() === "" && row.unitCost.trim() === "") continue;
    const quantity = parse(row.quantity);
    const unitCost = parse(row.unitCost);
    if (quantity === null || unitCost === null) continue;
    lines.push({
      name: row.name.trim(),
      quantity,
      unitCost,
      lineCost: round2(quantity * unitCost),
    });
  }
  return lines;
}
