import type { Vertical } from "@/features/feature-2/lib/types";

/**
 * Cross-feature URL contract from HANDOFF.md §3:
 * /group-orders/new?storeId=&storeName=&itemId=&itemName=&price=
 * `price` is integer paise. Malformed values are ignored individually so a
 * partially bad handoff still opens a usable create form.
 */
export interface HandoffPrefill {
  storeId: string;
  storeName?: string;
  itemId?: string;
  itemName?: string;
  pricePaise?: number;
  vertical: Vertical;
}

const ID_PATTERN = /^[A-Za-z0-9_.:-]{1,100}$/;
const PRICE_PATTERN = /^\d{1,9}$/;
const MAX_PRICE_PAISE = 100_000_000;

function cleanName(value: string | null): string | undefined {
  if (!value) return undefined;
  const cleaned = value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return cleaned || undefined;
}

export function inferVertical(storeId: string, itemId?: string): Vertical {
  if (storeId.startsWith("store_") || storeId.startsWith("im_")) {
    return "instamart";
  }
  if (itemId?.startsWith("item_")) return "food";
  return "food";
}

export function parseHandoff(search: string): HandoffPrefill | null {
  const params = new URLSearchParams(search);
  const storeId = params.get("storeId")?.trim() ?? "";
  if (!ID_PATTERN.test(storeId)) return null;

  const rawItemId = params.get("itemId")?.trim() ?? "";
  const itemId = ID_PATTERN.test(rawItemId) ? rawItemId : undefined;

  const rawPrice = params.get("price")?.trim() ?? "";
  const pricePaise =
    PRICE_PATTERN.test(rawPrice) &&
    Number.isSafeInteger(Number(rawPrice)) &&
    Number(rawPrice) <= MAX_PRICE_PAISE
      ? Number(rawPrice)
      : undefined;

  const storeName = cleanName(params.get("storeName"));
  const itemName = cleanName(params.get("itemName"));

  return {
    storeId,
    ...(storeName ? { storeName } : {}),
    ...(itemId ? { itemId } : {}),
    ...(itemName ? { itemName } : {}),
    ...(pricePaise !== undefined ? { pricePaise } : {}),
    vertical: inferVertical(storeId, itemId),
  };
}
