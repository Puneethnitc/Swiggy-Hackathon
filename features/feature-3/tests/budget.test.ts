import { describe, expect, it } from "vitest";
import {
  effectiveBudgetPaise,
  fitsBudget,
  remainingBudgetPaise,
  sumSpendPaise,
} from "@/features/feature-3/lib/budget";
import { formatPaise, rupeesToPaise } from "@/shared/lib/money";

describe("budget arithmetic in integer paise", () => {
  it("converts rupees and formats paise", () => {
    expect(rupeesToPaise(149.5)).toBe(14950);
    expect(formatPaise(14950)).toContain("149.50");
  });

  it("sums logged spend without floats", () => {
    expect(sumSpendPaise([12000, 3550, 0, 990])).toBe(16540);
    expect(sumSpendPaise([])).toBe(0);
  });

  it("rejects invalid paise", () => {
    expect(() => sumSpendPaise([100, -1])).toThrow(RangeError);
    expect(() => sumSpendPaise([100.5])).toThrow(RangeError);
    expect(() => remainingBudgetPaise(1000, -5)).toThrow(RangeError);
  });

  it("computes remaining daily budget and clamps overspend", () => {
    expect(remainingBudgetPaise(15000, 4200)).toBe(10800);
    expect(remainingBudgetPaise(15000, 15000)).toBe(0);
    expect(remainingBudgetPaise(15000, 18000)).toBe(0);
  });

  it("checks and combines budget caps", () => {
    expect(fitsBudget(15000, 15000)).toBe(true);
    expect(fitsBudget(15001, 15000)).toBe(false);
    expect(fitsBudget(99999, null)).toBe(true);
    expect(effectiveBudgetPaise([null, 15000, 9000])).toBe(9000);
    expect(effectiveBudgetPaise([null, undefined])).toBeNull();
  });
});
