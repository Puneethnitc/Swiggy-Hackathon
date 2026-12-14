import { describe, expect, it } from "vitest";
import {
  canCancel,
  canEdit,
  canJoin,
  canPlace,
  isPastClosesAt,
  validatePlacementItems,
} from "@/features/feature-2/lib/rules";
import type { CatalogItem } from "@/features/feature-2/lib/types";

const catalog: CatalogItem[] = [
  { catalogItemId: "item_a", name: "A", unitPricePaise: 10_000 },
  { catalogItemId: "item_b", name: "B", unitPricePaise: 4_500 },
];

function line(id: string, pricePaise: number, qty = 1) {
  return {
    catalog_item_id: id,
    unit_price_paise: pricePaise,
    qty,
  };
}

describe("validatePlacementItems", () => {
  it("accepts lines from the bound store and merges duplicates", () => {
    const result = validatePlacementItems({
      orderStoreId: "rest_a",
      catalogStoreId: "rest_a",
      items: [line("item_a", 10_000, 2), line("item_a", 10_000, 1)],
      catalog,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lines).toEqual([
        { catalogItemId: "item_a", qty: 3, unitPricePaise: 10_000 },
      ]);
    }
  });

  it("rejects a mixed-store cart before any MCP cart call", () => {
    const result = validatePlacementItems({
      orderStoreId: "rest_a",
      catalogStoreId: "rest_a",
      items: [line("item_a", 10_000), line("item_from_other_store", 9_900)],
      catalog,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toContain("Mixed-store");
      expect(result.invalidItemIds).toEqual(["item_from_other_store"]);
    }
  });

  it("rejects a catalog from a different store", () => {
    const result = validatePlacementItems({
      orderStoreId: "rest_a",
      catalogStoreId: "rest_b",
      items: [line("item_a", 10_000)],
      catalog,
    });

    expect(result.ok).toBe(false);
  });

  it("rejects a snapshot price that no longer matches the catalog", () => {
    const result = validatePlacementItems({
      orderStoreId: "rest_a",
      catalogStoreId: "rest_a",
      items: [line("item_b", 4_000)],
      catalog,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toContain("price changed");
      expect(result.priceMismatches).toEqual([
        { catalogItemId: "item_b", storedPaise: 4_000, catalogPaise: 4_500 },
      ]);
    }
  });

  it("rejects an empty cart", () => {
    const result = validatePlacementItems({
      orderStoreId: "rest_a",
      catalogStoreId: "rest_a",
      items: [],
      catalog,
    });
    expect(result.ok).toBe(false);
  });
});

describe("order lifecycle rules", () => {
  const now = Date.parse("2026-12-14T12:00:00.000Z");
  const open = {
    status: "OPEN",
    closes_at: "2026-12-14T12:20:00.000Z",
    host_id: "host",
  };
  const expired = {
    status: "OPEN",
    closes_at: "2026-12-14T11:59:00.000Z",
    host_id: "host",
  };

  it("treats closes_at as authoritative", () => {
    expect(isPastClosesAt(open.closes_at, now)).toBe(false);
    expect(isPastClosesAt(expired.closes_at, now)).toBe(true);
    expect(canJoin(open, now)).toBe(true);
    expect(canJoin(expired, now)).toBe(false);
    expect(canEdit(expired, now)).toBe(false);
  });

  it("allows cancel only before placement", () => {
    expect(canCancel({ status: "OPEN" })).toBe(true);
    expect(canCancel({ status: "LOCKED" })).toBe(true);
    expect(canCancel({ status: "PLACED" })).toBe(false);
    expect(canCancel({ status: "CANCELLED" })).toBe(false);
  });

  it("requires the visible unpaid override to place a locked order", () => {
    expect(
      canPlace({ status: "LOCKED", itemCount: 2, unpaidCount: 0, allowUnpaid: false }),
    ).toBe(true);
    expect(
      canPlace({ status: "LOCKED", itemCount: 2, unpaidCount: 1, allowUnpaid: false }),
    ).toBe(false);
    expect(
      canPlace({ status: "LOCKED", itemCount: 2, unpaidCount: 1, allowUnpaid: true }),
    ).toBe(true);
    expect(
      canPlace({ status: "OPEN", itemCount: 2, unpaidCount: 0, allowUnpaid: true }),
    ).toBe(false);
    expect(
      canPlace({ status: "LOCKED", itemCount: 0, unpaidCount: 0, allowUnpaid: true }),
    ).toBe(false);
  });
});
