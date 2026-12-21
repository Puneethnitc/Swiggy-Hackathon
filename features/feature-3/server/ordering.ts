import { McpError } from "@/shared/mcp/errors";
import {
  getFoodCart,
  updateFoodCart,
  type FoodCartInput,
} from "@/shared/mcp/tools/food";
import {
  getInstamartCart,
  updateInstamartCart,
  type InstamartCartInput,
} from "@/shared/mcp/tools/instamart";
import type { FoodCart, InstamartCart } from "@/shared/mcp/tools/types";
import type { CartAddResult, ErrorCode } from "@/features/feature-3/lib/types";
import {
  asRecord,
  asString,
  getFeature3Db,
} from "@/features/feature-3/server/db";
import { Feature3Error } from "@/features/feature-3/server/errors";
import { resolveSwiggyAddressId } from "@/features/feature-3/server/swiggy";

export interface FoodCartTarget {
  restaurantId: string;
  restaurantName?: string;
  menuItemId: string;
  name: string;
}

export interface InstamartCartTarget {
  spinId: string;
  skuId: string;
  name: string;
}

function positiveQuantity(quantity: number): number {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
    throw new Feature3Error(
      "VALIDATION",
      "Cart quantity must be a whole number between 1 and 10.",
    );
  }
  return quantity;
}

/**
 * Swiggy Food carts hold one restaurant at a time. Read the live cart first
 * and merge only when it is empty or belongs to the same restaurant; never
 * silently replace another restaurant's cart.
 */
export function mergeFoodCartItems(
  current: FoodCart,
  target: FoodCartTarget,
  quantity: number,
): FoodCartInput[] {
  const addQuantity = positiveQuantity(quantity);
  if (current.items.length > 0) {
    if (!current.restaurantId) {
      throw new Feature3Error(
        "UNSUPPORTED",
        "Nutri could not verify which restaurant your live Swiggy Food cart belongs to, so it will not change the cart. Check your cart in Swiggy first.",
      );
    }
    if (current.restaurantId !== target.restaurantId) {
      const label = current.restaurantName
        ? ` (${current.restaurantName})`
        : "";
      throw new Feature3Error(
        "UNSUPPORTED",
        `Your live Swiggy Food cart already has items from another restaurant${label}. Swiggy Food carts hold one restaurant at a time, so Nutri will not replace it. Clear that cart in Swiggy first, then try again.`,
      );
    }
    if (current.items.some((item) => !item.menuItemId.trim())) {
      throw new Feature3Error(
        "UNSUPPORTED",
        "Your live Swiggy Food cart has an item Nutri cannot update safely, so it will not change the cart. Update the cart in Swiggy first, then try again.",
      );
    }
  }

  const merged: FoodCartInput[] = current.items.map((item) => ({
    menuItemId: item.menuItemId,
    quantity: Math.max(1, item.qty),
  }));
  const existing = merged.find(
    (item) => item.menuItemId === target.menuItemId,
  );
  if (existing) {
    existing.quantity += addQuantity;
  } else {
    merged.push({ menuItemId: target.menuItemId, quantity: addQuantity });
  }
  return merged;
}

export function mergeInstamartCartItems(
  current: InstamartCart,
  target: InstamartCartTarget,
  quantity: number,
): InstamartCartInput[] {
  const addQuantity = positiveQuantity(quantity);
  if (current.items.some((item) => !item.spinId || !item.skuId)) {
    throw new Feature3Error(
      "UNSUPPORTED",
      "Your live Swiggy Instamart cart has an item Nutri cannot update safely, so it will not change the cart. Update the cart in Swiggy first, then try again.",
    );
  }

  const merged: InstamartCartInput[] = current.items.map((item) => ({
    spinId: item.spinId,
    skuId: item.skuId,
    quantity: Math.max(1, item.qty),
  }));
  const existing = merged.find(
    (item) => item.spinId === target.spinId && item.skuId === target.skuId,
  );
  if (existing) {
    existing.quantity += addQuantity;
  } else {
    merged.push({
      spinId: target.spinId,
      skuId: target.skuId,
      quantity: addQuantity,
    });
  }
  return merged;
}

async function loadRecommendationRow(input: {
  userId: string;
  vertical: "food" | "instamart";
  externalId: string;
}): Promise<Record<string, unknown>> {
  const db = getFeature3Db();
  const { data, error } = await db
    .from("feature3_recommendations")
    .select("*")
    .eq("user_id", input.userId)
    .eq("vertical", input.vertical)
    .eq("external_id", input.externalId)
    .order("fetched_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Recommendation load failed: ${error.message}`);
  if (!data) {
    throw new Feature3Error(
      "NOT_FOUND",
      "That live recommendation is no longer available. Ask Nutri again for a current option.",
    );
  }
  return asRecord(data);
}

function mapCartFailure(error: unknown): unknown {
  if (!(error instanceof McpError)) return error;
  let code: ErrorCode;
  let message: string;
  switch (error.code) {
    case "AUTH_REQUIRED":
      code = "MCP_AUTH";
      message =
        "Please reconnect your Swiggy account to add items to your cart.";
      break;
    case "RATE_LIMITED":
      code = "MCP_RATE_LIMITED";
      message =
        "Too many requests right now. Wait a few seconds and try again.";
      break;
    case "TIMEOUT":
      code = "MCP_TIMEOUT";
      message = "Swiggy took too long to respond. Please try again.";
      break;
    case "UNAVAILABLE":
      code = "MCP_UNAVAILABLE";
      message =
        "Swiggy is temporarily unavailable. Nothing was changed in your cart.";
      break;
    case "INVALID_RESPONSE":
      code = "MCP_TOOL_ERROR";
      message =
        "Swiggy sent an unexpected response. Please check your Swiggy cart and try again.";
      break;
    default: {
      code = "MCP_TOOL_ERROR";
      const detail = error.message
        .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
        .slice(0, 240);
      message = detail
        ? `Couldn't add this item: ${detail}`
        : "Couldn't add this item right now. Check your Swiggy cart or try another dish.";
    }
  }
  return new Feature3Error(code, message);
}

function cartTotals(
  vertical: "food" | "instamart",
  addedName: string,
  targetQuantity: number,
  totalItems: number,
  cart: {
    restaurantName?: string;
    itemTotalPaise: number;
    deliveryFeePaise: number;
    totalPaise: number;
  },
): CartAddResult {
  return {
    vertical,
    addedName,
    targetQuantity,
    totalItems,
    ...(cart.restaurantName ? { restaurantName: cart.restaurantName } : {}),
    itemTotalPaise: cart.itemTotalPaise,
    deliveryFeePaise: cart.deliveryFeePaise,
    totalPaise: cart.totalPaise,
    verifiedAt: new Date().toISOString(),
  };
}

export async function addRecommendationToCart(input: {
  userId: string;
  vertical: "food" | "instamart";
  externalId: string;
  quantity: number;
}): Promise<CartAddResult> {
  try {
    const row = await loadRecommendationRow(input);
    const livePayload = asRecord(row.live_payload);
    const cartRef = asRecord(livePayload.cart);
    const name = asString(row.name, "Recommended item");

    if (input.vertical === "food") {
      const restaurantId = asString(cartRef.restaurantId);
      const menuItemId = asString(cartRef.menuItemId) || input.externalId;
      if (!restaurantId || !menuItemId) {
        throw new Feature3Error(
          "UNSUPPORTED",
          "This saved recommendation has no live cart details. Ask Nutri again for a fresh option.",
        );
      }
      const restaurantName = asString(livePayload.restaurantName) || undefined;
      const addressId = await resolveSwiggyAddressId();
      const current = await getFoodCart({ addressId });
      const items = mergeFoodCartItems(
        current,
        { restaurantId, restaurantName, menuItemId, name },
        input.quantity,
      );
      const updated = await updateFoodCart({
        restaurantId,
        ...(restaurantName ? { restaurantName } : {}),
        addressId,
        items,
      });
      const line = updated.items.find(
        (item) => item.menuItemId === menuItemId,
      );
      if (!line) {
        throw new Feature3Error(
          "UNSUPPORTED",
          "Couldn't confirm this item in your Swiggy cart. It may be unavailable, closed right now, or need extra options picked in the Swiggy app.",
        );
      }
      const totalItems = updated.items.reduce(
        (sum, item) => sum + Math.max(1, item.qty),
        0,
      );
      return cartTotals("food", name, line.qty, totalItems, {
        restaurantName: updated.restaurantName ?? restaurantName,
        itemTotalPaise: updated.itemTotalPaise,
        deliveryFeePaise: updated.deliveryFeePaise,
        totalPaise: updated.totalPaise,
      });
    }

    const spinId = asString(cartRef.spinId);
    const skuId = asString(cartRef.skuId);
    if (!spinId || !skuId) {
      throw new Feature3Error(
        "UNSUPPORTED",
        "This saved recommendation has no live cart details. Ask Nutri again for a fresh option.",
      );
    }
    const addressId = await resolveSwiggyAddressId();
    const current = await getInstamartCart();
    const items = mergeInstamartCartItems(
      current,
      { spinId, skuId, name },
      input.quantity,
    );
    const updated = await updateInstamartCart({
      items,
      selectedAddressId: addressId,
    });
    const line = updated.items.find(
      (item) => item.spinId === spinId && item.skuId === skuId,
    );
    if (!line) {
      throw new Feature3Error(
        "UNSUPPORTED",
        "Couldn't confirm this item in your Instamart cart. It may be out of stock right now — please check the Swiggy app.",
      );
    }
    const totalItems = updated.items.reduce(
      (sum, item) => sum + Math.max(1, item.qty),
      0,
    );
    return cartTotals("instamart", name, line.qty, totalItems, {
      itemTotalPaise: updated.itemTotalPaise,
      deliveryFeePaise: updated.deliveryFeePaise,
      totalPaise: updated.totalPaise,
    });
  } catch (error) {
    throw mapCartFailure(error);
  }
}
