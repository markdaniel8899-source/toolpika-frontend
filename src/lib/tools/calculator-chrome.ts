/** Per-tool chrome details for the compact calculator card layout. */
export const CALCULATOR_RIBBON_LINES: Record<string, string> = {
  "percentage-calculator": "Labels follow the question, no generic X / Y.",
  "aspect-ratio-calculator": "One ratio, one target size. Nothing else.",
  "compound-interest-calculator": "Monthly compounding by default, change only what you need.",
  "loan-emi-calculator": "EMI updates as you type. No hidden fee fields.",
  "bmi-calculator": "Enter your own numbers. Starting values are examples, not targets.",
  "pomodoro-timer": "Only the four numbers you actually change.",
  "tdee-calculator": "Maintenance first, then your cut or gain reference.",
  "protein-target-calculator": "A range you can actually plan meals around.",
  "tip-bill-split-calculator": "Bill, tip, people. That is the whole form.",
  "discount-calculator": "Percent or amount off, one line, one answer.",
  "profit-margin-calculator": "Margin and markup side by side, finally.",
  "calorie-deficit-calculator": "A realistic pace, not a promise.",
  "drink-calories-calculator": "Pick a drink, set the count, read the total.",
  "walking-calories-calculator": "Weight, distance, pace, nothing else.",
  "freelance-rate-calculator": "Work backwards from the income you want.",
  "break-even-calculator": "The one number that matters, with its context.",
  "rent-vs-buy-calculator": "A quick comparison, not a financial model.",
  "age-calculator": "Two dates in, one clear answer out.",
  "sales-tax-calculator": "Add or extract, with quantity handled.",
  "savings-goal-calculator": "Monthly deposit plus compounding, shown plainly.",
  "fuel-cost-calculator": "Distance, efficiency, price. The answer follows.",
  "stopwatch-timer": "One big clock. Laps underneath when you need them.",
  "electricity-bill-calculator": "One appliance at a time, scaled to month and year.",
  "due-date-calculator": "One method selected, one date calculated.",
  "ppi-calculator": "Pixels and diagonal in, sharpness out.",
  "gpa-calculator": "Add courses in rows. The result stays visible on the right.",
  "roi-calculator": "Return, multiple and annualised rate together.",
  "timezone-converter": "One moment, three cities, no scrolling.",
  "restaurant-food-cost-calculator": "Ingredient cost, portions and target. One clear menu price.",
  "landed-cost-estimator": "Duty, tax and freight spread across every unit in the shipment.",
};

export const CALCULATOR_UNIT_SWITCH_TOOLS = new Set([
  "bmi-calculator",
  "tdee-calculator",
  "walking-calories-calculator",
]);

export const CALCULATOR_TIMER_TOOLS = new Set([
  "pomodoro-timer",
  "stopwatch-timer",
]);

export type DrawerData = {
  title: string;
  ratios: { label: string; percent: number }[];
  rows: string[][];
};

export const CALCULATOR_DRAWERS: Record<string, DrawerData> = {
  "compound-interest-calculator": {
    title: "Year-by-year schedule",
    ratios: [{ label: "Principal", percent: 37 }, { label: "Interest", percent: 63 }],
    rows: [
      ["Year", "Opening", "Interest", "Closing"],
      ["1", "10,000.00", "1,000.00", "11,000.00"],
      ["5", "14,641.00", "1,464.10", "16,105.10"],
      ["10", "21,724.54", "5,335.00", "27,059.54"],
    ],
  },
  "loan-emi-calculator": {
    title: "Amortisation preview",
    ratios: [{ label: "Principal", percent: 48 }, { label: "Interest", percent: 52 }],
    rows: [
      ["Year", "Principal paid", "Interest paid", "Balance"],
      ["1", "10,214", "20,455", "239,786"],
      ["5", "55,120", "120,150", "194,880"],
      ["20", "250,000", "271,265", "0"],
    ],
  },
  "gpa-calculator": {
    title: "Course breakdown",
    ratios: [{ label: "A", percent: 50 }, { label: "A-", percent: 25 }, { label: "B", percent: 25 }],
    rows: [
      ["Course", "Credits", "Grade", "Points"],
      ["Algebra", "4", "A", "16"],
      ["Biology", "4", "A-", "14"],
      ["History", "4", "B", "12"],
    ],
  },
  "stopwatch-timer": {
    title: "Split laps",
    ratios: [{ label: "Lap 1", percent: 33 }, { label: "Lap 2", percent: 28 }, { label: "Lap 3", percent: 39 }],
    rows: [
      ["Lap", "Split", "Best", "Total"],
      ["1", "14.02", "14.02", "14.02"],
      ["2", "12.04", "12.04", "26.06"],
      ["3", "16.12", "12.04", "42.18"],
    ],
  },
};
