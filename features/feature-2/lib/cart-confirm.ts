export interface ExpectedCartLine {
  /**
   * Stable line identity: the menu item id for Food, `spinId:skuId` for
   * Instamart.
   */
  key: string;
  qty: number;
  unitPricePaise: number;
}

export interface ConfirmedCartLine {
  key: string;
  qty: number;
  lineTotalPaise: number;
}

function tally(lines: { key: string; qty: number }[]): Map<string, number> {
  const byKey = new Map<string, number>();
  for (const line of lines) {
    byKey.set(line.key, (byKey.get(line.key) ?? 0) + line.qty);
  }
  return byKey;
}

/**
 * Compares the validated group cart against the cart the commerce provider
 * confirmed, line by line. Returns null when they match, otherwise a
 * human-readable reason. Aggregate totals alone can hide swapped, missing, or
 * extra lines, so identity and per-line quantity are compared as multisets and
 * the per-line totals must also agree.
 */
export function diffConfirmedCartLines(
  expected: ExpectedCartLine[],
  confirmed: ConfirmedCartLine[],
): string | null {
  const expectedByKey = tally(expected);
  const confirmedByKey = tally(confirmed);

  for (const [key, qty] of expectedByKey) {
    const confirmedQty = confirmedByKey.get(key) ?? 0;
    if (confirmedQty !== qty) {
      return `line "${key}" was confirmed with ${confirmedQty} item(s), expected ${qty}`;
    }
  }
  for (const key of confirmedByKey.keys()) {
    if (!expectedByKey.has(key)) {
      return `the confirmed cart contains an unexpected line "${key}"`;
    }
  }

  const expectedTotal = expected.reduce(
    (total, line) => total + line.unitPricePaise * line.qty,
    0,
  );
  const confirmedTotal = confirmed.reduce(
    (total, line) => total + line.lineTotalPaise,
    0,
  );
  if (confirmedTotal !== expectedTotal) {
    return `line totals differ (confirmed ${confirmedTotal} paise, expected ${expectedTotal} paise)`;
  }
  return null;
}
