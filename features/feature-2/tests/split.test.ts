import { describe, expect, it } from "vitest";
import { splitBill, sumPaise } from "@/shared/lib/money";
import { buildOrderSplit } from "@/features/feature-2/lib/cart";
import type { ItemRow, MemberRow } from "@/features/feature-2/lib/types";

/**
 * Deterministic pseudo-random generator so a failing property always reports
 * the same seed and case.
 */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function member(id: string, joinedAt: string): MemberRow {
  return {
    order_id: "order-1",
    user_id: id,
    joined_at: joinedAt,
    paid_at: null,
    payment_ref: null,
    share_paise: 0,
  };
}

function item(
  id: string,
  userId: string,
  unitPricePaise: number,
  qty: number,
): ItemRow {
  return {
    id,
    order_id: "order-1",
    user_id: userId,
    catalog_item_id: `catalog-${id}`,
    name: `Item ${id}`,
    unit_price_paise: unitPricePaise,
    qty,
    image_url: null,
    created_at: joinedAtFor(id),
  };
}

function joinedAtFor(seed: string): string {
  const total = [...seed].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return new Date(2026, 0, 1, 0, 0, total).toISOString();
}

describe("splitBill invariants", () => {
  it("splits 0–12 members with integer paise and an exact total", () => {
    const random = mulberry32(20261214);
    for (let trial = 0; trial < 500; trial += 1) {
      const memberCount = 1 + Math.floor(random() * 12);
      const subtotals = Array.from({ length: memberCount }, () =>
        Math.floor(random() * 100_000),
      );
      const Fee = Math.floor(random() * 10_001);
      const hostIndex = Math.floor(random() * memberCount);

      const split = splitBill(subtotals, Fee, hostIndex);

      expect(split.sharesPaise).toHaveLength(memberCount);
      expect(sumPaise(split.sharesPaise)).toBe(sumPaise(subtotals) + Fee);
      expect(split.totalPaise).toBe(sumPaise(subtotals) + Fee);
      expect(split.remainderPaise).toBeGreaterThanOrEqual(0);
      expect(split.remainderPaise).toBeLessThan(memberCount);
      for (const [index, share] of split.sharesPaise.entries()) {
        expect(Number.isSafeInteger(share)).toBe(true);
        expect(share).toBeGreaterThanOrEqual(0);
        expect(share).toBeGreaterThanOrEqual(subtotals[index]);
      }
      if (memberCount > 1) {
        expect(split.remainderPaise).toBeLessThanOrEqual(memberCount - 1);
      }
    }
  });

  it("puts the rounding remainder on the host only", () => {
    const split = splitBill([1000, 1000, 1000], 100, 1);
    expect(split.perMemberFeePaise).toBe(33);
    expect(split.remainderPaise).toBe(1);
    expect(split.sharesPaise).toEqual([1033, 1034, 1033]);
  });

  it("rejects an out-of-range host index", () => {
    expect(() => splitBill([100], 0, 1)).toThrow(RangeError);
  });
});

describe("buildOrderSplit", () => {
  it("keeps per-member subtotals and the exact group total", () => {
    const members = [
      member("host", "2026-01-01T00:00:00.000Z"),
      member("member-1", "2026-01-01T00:01:00.000Z"),
      member("member-2", "2026-01-01T00:02:00.000Z"),
    ];
    const items = [
      item("a", "host", 14900, 2),
      item("b", "member-1", 8900, 1),
      item("c", "member-2", 4500, 3),
    ];

    const split = buildOrderSplit({
      members,
      items,
      hostId: "host",
      deliveryFeePaise: 2500,
    });

    expect(split.subtotalPaise).toBe(52_200);
    expect(split.totalPaise).toBe(54_700);
    expect(
      sumPaise(split.members.map((entry) => entry.sharePaise)),
    ).toBe(54_700);
    expect(split.members.find((entry) => entry.userId === "host")?.isHost).toBe(
      true,
    );
  });

  it("splits delivery across members even when someone ordered nothing", () => {
    const members = [
      member("host", "2026-01-01T00:00:00.000Z"),
      member("guest", "2026-01-01T00:01:00.000Z"),
    ];
    const split = buildOrderSplit({
      members,
      items: [item("a", "host", 10_000, 1)],
      hostId: "host",
      deliveryFeePaise: 2500,
    });

    const guest = split.members.find((entry) => entry.userId === "guest");
    expect(guest?.subtotalPaise).toBe(0);
    expect(guest?.sharePaise).toBe(1250);
    expect(sumPaise(split.members.map((entry) => entry.sharePaise))).toBe(
      12_500,
    );
  });
});
