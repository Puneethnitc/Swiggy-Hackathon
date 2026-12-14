import type { CatalogItem, OrderStatus } from "@/features/feature-2/lib/types";

export interface OrderLike {
  status: string;
  closes_at: string;
  host_id: string;
}

export function isPastClosesAt(closesAt: string, now = Date.now()): boolean {
  const target = Date.parse(closesAt);
  return Number.isNaN(target) || target <= now;
}

export function isOpenOrder(order: OrderLike, now = Date.now()): boolean {
  return order.status === "OPEN" && !isPastClosesAt(order.closes_at, now);
}

export function canJoin(order: OrderLike, now = Date.now()): boolean {
  return isOpenOrder(order, now);
}

export function canEdit(order: OrderLike, now = Date.now()): boolean {
  return isOpenOrder(order, now);
}

export function canCancel(order: { status: string }): boolean {
  return order.status === "OPEN" || order.status === "LOCKED";
}

export function canPlace(input: {
  status: OrderStatus | string;
  itemCount: number;
  unpaidCount: number;
  allowUnpaid: boolean;
}): boolean {
  if (input.status !== "LOCKED") return false;
  if (input.itemCount < 1) return false;
  return input.unpaidCount === 0 || input.allowUnpaid;
}

export interface ItemForValidation {
  catalog_item_id: string;
  unit_price_paise: number;
  qty: number;
}

export interface MergedLine {
  catalogItemId: string;
  qty: number;
  unitPricePaise: number;
}

export type PlacementValidation =
  | { ok: true; lines: MergedLine[] }
  | {
      ok: false;
      reason: string;
      invalidItemIds?: string[];
      priceMismatches?: Array<{
        catalogItemId: string;
        storedPaise: number;
        catalogPaise: number;
      }>;
    };

/**
 * Server-side guard: the order catalog must be the bound store's catalog and
 * every stored line must belong to it at the stored snapshot price. A line
 * from another store (mixed cart) is rejected before any MCP cart call.
 */
export function validatePlacementItems(input: {
  orderStoreId: string;
  catalogStoreId: string;
  items: ItemForValidation[];
  catalog: CatalogItem[];
}): PlacementValidation {
  if (input.catalogStoreId !== input.orderStoreId) {
    return {
      ok: false,
      reason: "The loaded catalog does not match the order's store.",
    };
  }
  if (input.items.length === 0) {
    return { ok: false, reason: "Add at least one item before placing." };
  }

  const byId = new Map(
    input.catalog.map((item) => [item.catalogItemId, item]),
  );
  const invalidItemIds = input.items
    .map((item) => item.catalog_item_id)
    .filter((id) => !byId.has(id));
  if (invalidItemIds.length > 0) {
    return {
      ok: false,
      reason:
        "Some items are not from this order's store. Mixed-store carts are not allowed.",
      invalidItemIds: Array.from(new Set(invalidItemIds)),
    };
  }

  const priceMismatches = input.items
    .filter(
      (item) =>
        byId.get(item.catalog_item_id)?.unitPricePaise !==
        item.unit_price_paise,
    )
    .map((item) => ({
      catalogItemId: item.catalog_item_id,
      storedPaise: item.unit_price_paise,
      catalogPaise: byId.get(item.catalog_item_id)?.unitPricePaise ?? 0,
    }));
  if (priceMismatches.length > 0) {
    return {
      ok: false,
      reason:
        "A store price changed after items were added. Re-add the affected items to refresh the snapshot.",
      priceMismatches,
    };
  }

  const merged = new Map<string, MergedLine>();
  for (const item of input.items) {
    const existing = merged.get(item.catalog_item_id);
    if (existing) {
      existing.qty += item.qty;
    } else {
      merged.set(item.catalog_item_id, {
        catalogItemId: item.catalog_item_id,
        qty: item.qty,
        unitPricePaise: item.unit_price_paise,
      });
    }
  }

  return { ok: true, lines: [...merged.values()] };
}
