import { describe, expect, it } from "vitest";

import { diffConfirmedCartLines } from "@/features/feature-2/lib/cart-confirm";

describe("diffConfirmedCartLines", () => {
  const line = (key: string, qty: number, unitPricePaise: number) => ({
    key,
    qty,
    unitPricePaise,
  });
  const confirmed = (key: string, qty: number, lineTotalPaise: number) => ({
    key,
    qty,
    lineTotalPaise,
  });

  it("returns null when quantities and line totals match", () => {
    const expected = [line("item_a", 2, 100), line("item_b", 1, 250)];
    const got = [
      confirmed("item_a", 2, 200),
      confirmed("item_b", 1, 250),
    ];
    expect(diffConfirmedCartLines(expected, got)).toBeNull();
  });

  it("is order-independent for line identity/quantity", () => {
    const expected = [line("item_a", 1, 100), line("item_b", 2, 50)];
    const got = [
      confirmed("item_b", 2, 100),
      confirmed("item_a", 1, 100),
    ];
    expect(diffConfirmedCartLines(expected, got)).toBeNull();
  });

  it("reports a missing confirmed line", () => {
    const expected = [line("item_a", 1, 100)];
    const got: Array<{ key: string; qty: number; lineTotalPaise: number }> = [];
    expect(diffConfirmedCartLines(expected, got)).toContain(
      'line "item_a" was confirmed with 0 item(s), expected 1',
    );
  });

  it("reports an unexpected confirmed line", () => {
    const expected = [line("item_a", 1, 100)];
    const got = [confirmed("item_a", 1, 100), confirmed("item_z", 1, 50)];
    expect(diffConfirmedCartLines(expected, got)).toContain(
      'the confirmed cart contains an unexpected line "item_z"',
    );
  });

  it("reports a quantity mismatch as a multiset", () => {
    const expected = [line("item_a", 2, 100)];
    const got = [confirmed("item_a", 1, 100)];
    expect(diffConfirmedCartLines(expected, got)).toContain(
      'line "item_a" was confirmed with 1 item(s), expected 2',
    );
  });

  it("reports a line-total mismatch", () => {
    const expected = [line("item_a", 2, 100)];
    const got = [confirmed("item_a", 2, 150)];
    expect(diffConfirmedCartLines(expected, got)).toContain(
      "line totals differ",
    );
  });

  it("reports quantity mismatch before total mismatch", () => {
    const expected = [line("item_a", 2, 100)];
    const got = [confirmed("item_a", 3, 300)];
    expect(diffConfirmedCartLines(expected, got)).toContain(
      'line "item_a" was confirmed with 3 item(s), expected 2',
    );
  });
});
