export function isNonNegativePaise(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

export function sumSpendPaise(values: number[]): number {
  return values.reduce((total, value) => {
    if (!isNonNegativePaise(value)) {
      throw new RangeError("Spend values must be non-negative integer paise.");
    }
    return total + value;
  }, 0);
}

export function remainingBudgetPaise(
  budgetPaise: number,
  spendPaise: number,
): number {
  if (!isNonNegativePaise(budgetPaise) || !isNonNegativePaise(spendPaise)) {
    throw new RangeError("Budget and spend must be non-negative integer paise.");
  }
  return Math.max(0, budgetPaise - spendPaise);
}

export function fitsBudget(
  pricePaise: number,
  budgetPaise: number | null,
): boolean {
  if (budgetPaise === null) return true;
  return pricePaise <= budgetPaise;
}

export function effectiveBudgetPaise(
  budgets: Array<number | null | undefined>,
): number | null {
  const usable = budgets.filter(
    (value): value is number => typeof value === "number" && value >= 0,
  );
  if (usable.length === 0) return null;
  return Math.min(...usable);
}
