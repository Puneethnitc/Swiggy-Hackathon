/**
 * Money is integer paise everywhere. No floats for prices or shares.
 */

export type Paise = number;

export function isPaise(value: unknown): value is Paise {
  return (
    typeof value === "number" && Number.isSafeInteger(value) && value >= 0
  );
}

export function assertPaise(value: number, label = "amount"): asserts value is Paise {
  if (!isPaise(value)) {
    throw new RangeError(`${label} must be a non-negative integer number of paise`);
  }
}

export function rupeesToPaise(rupees: number): Paise {
  if (!Number.isFinite(rupees)) {
    throw new RangeError("rupees must be a finite number");
  }
  const paise = Math.round(rupees * 100);
  assertPaise(paise, "rupeesToPaise");
  return paise;
}

export function paiseToRupees(paise: Paise): number {
  assertPaise(paise);
  return paise / 100;
}

export function formatPaise(
  paise: Paise,
  options: { withSymbol?: boolean } = {},
): string {
  assertPaise(paise);
  return new Intl.NumberFormat("en-IN", {
    style: options.withSymbol === false ? "decimal" : "currency",
    currency: "INR",
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paiseToRupees(paise));
}

export function sumPaise(values: Paise[]): Paise {
  return values.reduce((total, value) => {
    assertPaise(value);
    return total + value;
  }, 0);
}

export interface DeliveryShare {
  perMemberPaise: Paise;
  remainderPaise: Paise;
}

/**
 * Equal delivery split. The rounding remainder always goes to the host.
 */
export function splitDeliveryFee(
  deliveryFeePaise: Paise,
  memberCount: number,
): DeliveryShare {
  assertPaise(deliveryFeePaise, "deliveryFeePaise");
  if (!Number.isInteger(memberCount) || memberCount < 1) {
    throw new RangeError("memberCount must be a positive integer");
  }
  const perMemberPaise = Math.floor(deliveryFeePaise / memberCount);
  return {
    perMemberPaise,
    remainderPaise: deliveryFeePaise - perMemberPaise * memberCount,
  };
}

export interface BillSplit {
  sharesPaise: Paise[];
  subtotalPaise: Paise;
  deliveryFeePaise: Paise;
  totalPaise: Paise;
  perMemberFeePaise: Paise;
  remainderPaise: Paise;
}

/**
 * Split item subtotals plus delivery across members. Invariant:
 * sum(shares) === sum(subtotals) + delivery fee.
 */
export function splitBill(
  subtotalsPaise: Paise[],
  deliveryFeePaise: Paise,
  hostIndex: number,
): BillSplit {
  if (subtotalsPaise.length < 1) {
    throw new RangeError("At least one member is required");
  }
  if (!Number.isInteger(hostIndex) || hostIndex < 0 || hostIndex >= subtotalsPaise.length) {
    throw new RangeError("hostIndex is out of range");
  }
  subtotalsPaise.forEach((value, index) =>
    assertPaise(value, `subtotalsPaise[${index}]`),
  );

  const subtotalPaise = sumPaise(subtotalsPaise);
  const { perMemberPaise, remainderPaise } = splitDeliveryFee(
    deliveryFeePaise,
    subtotalsPaise.length,
  );
  const sharesPaise = subtotalsPaise.map((subtotal, index) => {
    const remainder = index === hostIndex ? remainderPaise : 0;
    return subtotal + perMemberPaise + remainder;
  });
  const totalPaise = subtotalPaise + deliveryFeePaise;

  if (sumPaise(sharesPaise) !== totalPaise) {
    throw new Error("Split invariant violated");
  }

  return {
    sharesPaise,
    subtotalPaise,
    deliveryFeePaise,
    totalPaise,
    perMemberFeePaise: perMemberPaise,
    remainderPaise,
  };
}
