"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { Calculator, Plus, Trash2 } from "lucide-react";
import {
  CopyButton,
  CurrencySelect,
  DownloadButton,
  HeroValue,
  StackBar,
  Stat,
  ToolEmpty,
  ToolField,
  ToolPane,
  ToolShell,
  numericInput,
  selectClassName,
  useCopyShortcut,
  type CalculatorCurrency,
} from "@/components/tools/workspace-ui";
import { useToolUi } from "./pdf-i18n";
import {
  calculateFoodCost,
  DEFAULTS,
  foodCostLines,
  type FoodCostIngredient,
} from "./restaurant-food-cost-calculator.logic";

const SLUG = "restaurant-food-cost-calculator";

function blankRow(id: string): FoodCostIngredient {
  return { id, name: "", quantity: "", unitCost: "" };
}

export default function RestaurantFoodCostCalculator() {
  const ui = useToolUi(SLUG);
  const locale = useLocale();
  const counter = useRef(0);

  const labels = useMemo(() => ({
    title: ui.read("toolTitle", "Restaurant food cost calculator"),
    input: ui.read("inputLabel", "Ingredients and pricing"),
    output: ui.read("outputLabel", "Portion cost breakdown"),
    sample: ui.read("sampleLabel", "Try sample"),
    clear: ui.read("clearLabel", "Clear"),
    copy: ui.read("copyLabel", "Copy"),
    copied: ui.read("copiedLabel", "Copied"),
    download: ui.read("downloadLabel", "Download"),
    empty: ui.read("emptyHint", "Add ingredients, portions and a menu price to see the food cost."),
    error: ui.read("errorHint", "Add a quantity and unit cost to every ingredient, then enter portions, a menu price and a target below 100 percent."),
    result: ui.read("resultLabel", "Cost per portion"),
    currency: ui.read("currencyLabel", "Currency"),
    costSplitLabel: ui.read("costSplitLabel", "Cost versus margin per portion"),
    privacy: ui.read("privacyRibbon", "Processed 100% locally in your browser."),
    ingredient: ui.read("ingredientLabel", "Ingredient"),
    ingredients: ui.read("ingredientsLabel", "Ingredients"),
    quantity: ui.read("quantityLabel", "Quantity"),
    unitCost: ui.read("unitCostLabel", "Unit cost"),
    portions: ui.read("portionsLabel", "Portions"),
    menuPrice: ui.read("menuPriceLabel", "Menu price"),
    target: ui.read("targetFoodCostLabel", "Target food cost %"),
    recipeCost: ui.read("recipeCostLabel", "Recipe cost"),
    foodCostPercent: ui.read("foodCostPercentLabel", "Food cost %"),
    grossMargin: ui.read("grossMarginLabel", "Gross margin"),
    grossMarginPercent: ui.read("grossMarginPercentLabel", "Gross margin %"),
    recommendedPrice: ui.read("recommendedPriceLabel", "Recommended menu price"),
    priceGap: ui.read("priceGapLabel", "Price gap"),
    add: ui.read("addIngredientLabel", "Add ingredient"),
    remove: ui.read("removeIngredientLabel", "Remove ingredient"),
    reportTitle: ui.read("reportTitle", "Food cost report"),
    ingredientPlaceholder: ui.read("ingredientPlaceholder", "e.g. Flour"),
    quantityPlaceholder: ui.read("quantityPlaceholder", "e.g. 1.5"),
    unitCostPlaceholder: ui.read("unitCostPlaceholder", "e.g. 2.40"),
    portionsPlaceholder: ui.read("portionsPlaceholder", "e.g. 12"),
    menuPricePlaceholder: ui.read("menuPricePlaceholder", "e.g. 18.00"),
    targetPlaceholder: ui.read("targetPlaceholder", "e.g. 30"),
    formula: ui.read("formulaLabel", "Food cost % = cost per portion / menu price x 100. Recommended price = cost per portion / (target / 100)."),
  }), [ui]);

  const [rows, setRows] = useState<FoodCostIngredient[]>(() => [blankRow("row-initial")]);
  const [currency, setCurrency] = useState<CalculatorCurrency>("USD");
  const [portions, setPortions] = useState("");
  const [menuPrice, setMenuPrice] = useState("");
  const [target, setTarget] = useState("");

  const input = useMemo(() => ({
    portions,
    menuPrice,
    targetFoodCostPercent: target,
    ingredients: rows.map(({ name, quantity, unitCost }) => ({ name, quantity, unitCost })),
  }), [portions, menuPrice, target, rows]);

  const calculation = useMemo(() => calculateFoodCost(input), [input]);
  const errorText = calculation.error ? labels.error : "";
  const ready = !calculation.error && calculation.ingredientCount > 0;

  const amount = useMemo(
    () => new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [locale, currency],
  );
  const quantityFormat = useMemo(
    () => new Intl.NumberFormat(locale, { maximumFractionDigits: 3 }),
    [locale],
  );
  const percent = useMemo(
    () => new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    [locale],
  );

  const reportText = useMemo(() => {
    if (!ready || !calculation) return "";
    return [
      labels.reportTitle,
      `${labels.result}: ${amount.format(calculation.costPerPortion)}`,
      `${labels.recipeCost}: ${amount.format(calculation.recipeCost)}`,
      `${labels.portions}: ${quantityFormat.format(Number(portions))}`,
      `${labels.menuPrice}: ${amount.format(Number(menuPrice))}`,
      `${labels.foodCostPercent}: ${percent.format(calculation.foodCostPercent)}%`,
      `${labels.grossMargin}: ${amount.format(calculation.grossMargin)}`,
      `${labels.grossMarginPercent}: ${percent.format(calculation.grossMarginPercent)}%`,
      `${labels.target}: ${percent.format(Number(target))}%`,
      `${labels.recommendedPrice}: ${amount.format(calculation.recommendedPrice)}`,
      `${labels.priceGap}: ${amount.format(calculation.priceGap)}`,
      "",
      labels.ingredients,
      ...foodCostLines(input).map((line) =>
        `${line.name || labels.ingredient}: ${quantityFormat.format(line.quantity)} x ${amount.format(line.unitCost)} = ${amount.format(line.lineCost)}`,
      ),
      "",
      labels.formula,
    ].join("\n");
  }, [ready, calculation, labels, amount, quantityFormat, percent, portions, menuPrice, target, input]);

  const handleCopy = useCallback(() => {
    if (reportText) void navigator.clipboard.writeText(reportText).catch(() => {});
  }, [reportText]);
  useCopyShortcut(handleCopy);

  const updateRow = (id: string, patch: Partial<FoodCostIngredient>) => {
    setRows((previous) => previous.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const addRow = () => {
    counter.current += 1;
    setRows((previous) => [...previous, blankRow(`new-${counter.current}`)]);
  };

  const removeRow = (id: string) => {
    setRows((previous) => previous.filter((row) => row.id !== id));
  };

  const handleSample = () => {
    counter.current += 1;
    setRows(DEFAULTS.ingredients.map((row) => ({ ...row })));
    setPortions(DEFAULTS.portions);
    setMenuPrice(DEFAULTS.menuPrice);
    setTarget(DEFAULTS.targetFoodCostPercent);
  };

  const handleReset = () => {
    counter.current += 1;
    setRows([blankRow(`new-${counter.current}`)]);
    setPortions("");
    setMenuPrice("");
    setTarget("");
  };

  return (
    <ToolShell
      slug={SLUG}
      title={labels.title}
      icon="ChefHat"
      sampleLabel={labels.sample}
      resetLabel={labels.clear}
      onSample={handleSample}
      onReset={handleReset}
      ribbonNote={labels.privacy}
      bodyClassName="tp-image-body--6-6"
      input={
        <ToolPane id="rfc-input-title" title={labels.input}>
          <div className="flex flex-col gap-3">
            {rows.map((row, index) => (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" key={row.id}>
                <ToolField label={`${labels.ingredient} ${index + 1}`} htmlFor={`rfc-name-${row.id}`}>
                  <input
                    id={`rfc-name-${row.id}`}
                    className={selectClassName}
                    value={row.name}
                    onChange={(event) => updateRow(row.id, { name: event.target.value })}
                    placeholder={labels.ingredientPlaceholder}
                    autoComplete="off"
                  />
                </ToolField>
                <ToolField label={labels.quantity} htmlFor={`rfc-quantity-${row.id}`}>
                  <input
                    id={`rfc-quantity-${row.id}`}
                    className={selectClassName}
                    value={row.quantity}
                    onChange={(event) => updateRow(row.id, { quantity: numericInput(event.target.value) })}
                    placeholder={labels.quantityPlaceholder}
                    inputMode="decimal"
                    autoComplete="off"
                    dir="ltr"
                    aria-invalid={Boolean(errorText)}
                  />
                </ToolField>
                <ToolField label={labels.unitCost} htmlFor={`rfc-cost-${row.id}`}>
                  <input
                    id={`rfc-cost-${row.id}`}
                    className={selectClassName}
                    value={row.unitCost}
                    onChange={(event) => updateRow(row.id, { unitCost: numericInput(event.target.value) })}
                    placeholder={labels.unitCostPlaceholder}
                    inputMode="decimal"
                    autoComplete="off"
                    dir="ltr"
                    aria-invalid={Boolean(errorText)}
                  />
                </ToolField>
                <div className="flex items-end">
                  <button
                    type="button"
                    className="tp-image-pill"
                    onClick={() => removeRow(row.id)}
                    disabled={rows.length === 1}
                    aria-label={`${labels.remove} ${index + 1}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
            <button type="button" className="tp-pc-detail" onClick={addRow}>
              <Plus className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
              {labels.add}
            </button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-[140px_repeat(3,minmax(0,1fr))]">
            <CurrencySelect id="rfc-currency" label={labels.currency} value={currency} onChange={setCurrency} className={selectClassName} />
            <ToolField label={labels.portions} htmlFor="rfc-portions">
              <input
                id="rfc-portions"
                className={selectClassName}
                value={portions}
                onChange={(event) => setPortions(numericInput(event.target.value))}
                placeholder={labels.portionsPlaceholder}
                inputMode="decimal"
                autoComplete="off"
                dir="ltr"
                aria-invalid={Boolean(errorText)}
              />
            </ToolField>
            <ToolField label={labels.menuPrice} htmlFor="rfc-price">
              <input
                id="rfc-price"
                className={selectClassName}
                value={menuPrice}
                onChange={(event) => setMenuPrice(numericInput(event.target.value))}
                placeholder={labels.menuPricePlaceholder}
                inputMode="decimal"
                autoComplete="off"
                dir="ltr"
                aria-invalid={Boolean(errorText)}
              />
            </ToolField>
            <ToolField label={labels.target} htmlFor="rfc-target">
              <input
                id="rfc-target"
                className={selectClassName}
                value={target}
                onChange={(event) => setTarget(numericInput(event.target.value))}
                placeholder={labels.targetPlaceholder}
                inputMode="decimal"
                autoComplete="off"
                dir="ltr"
                aria-invalid={Boolean(errorText)}
              />
            </ToolField>
          </div>
        </ToolPane>
      }
      result={
        <ToolPane
          id="rfc-result-title"
          title={labels.output}
          result
        >
          {!ready || !calculation ? (
            <ToolEmpty icon={<Calculator className="h-5 w-5" aria-hidden="true" />} title={labels.empty} hint={errorText || undefined} />
          ) : (
            <div className="flex flex-col gap-4">
              <HeroValue
                label={`${labels.result} · ${currency}`}
                value={amount.format(calculation.costPerPortion)}
                note={`${labels.portions}: ${quantityFormat.format(Number(portions))}`}
              />
              <StackBar
                label={labels.costSplitLabel}
                segments={[
                  { label: labels.foodCostPercent, value: Math.max(0, calculation.costPerPortion), color: "#4f46e5" },
                  { label: labels.grossMargin, value: Math.max(0, calculation.grossMargin), color: "#0d9488" },
                ]}
              />
              <dl className="grid grid-cols-2 gap-3">
                <Stat label={labels.recipeCost} value={amount.format(calculation.recipeCost)} />
                <Stat label={labels.foodCostPercent} value={`${percent.format(calculation.foodCostPercent)}%`} />
                <Stat label={labels.grossMargin} value={amount.format(calculation.grossMargin)} />
                <Stat label={labels.grossMarginPercent} value={`${percent.format(calculation.grossMarginPercent)}%`} />
              </dl>
              <div className="tp-tool-group tp-tool-group--flush">
                <span className="tp-tool-group-title">{labels.recommendedPrice}</span>
                <output dir="ltr" className="tp-hero-value-text">{amount.format(calculation.recommendedPrice)}</output>
                <p className="tp-tool-hint">{`${labels.priceGap}: ${amount.format(calculation.priceGap)}`}</p>
              </div>
              <p className="tp-tool-hint">{labels.formula}</p>
              <div className="flex flex-wrap justify-center gap-2" style={{ marginTop: 4 }}>
                <CopyButton text={reportText} label={labels.copy} copiedLabel={labels.copied} />
                <DownloadButton
                  content={reportText}
                  fileName={`${SLUG}-report.txt`}
                  label={labels.download}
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
