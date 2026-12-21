import { randomUUID } from "node:crypto";
import { getDemoModes } from "@/shared/config/env";
import { DEMO_CAMPUS } from "@/shared/config/demo";
import { formatPaise } from "@/shared/lib/money";
import {
  getFoodCart,
  getFoodDeliveryStatus,
  placeFoodOrder,
  updateFoodCart,
} from "@/shared/mcp/tools/food";
import {
  checkoutInstamart,
  getInstamartCart,
  trackInstamartOrder,
  updateInstamartCart,
} from "@/shared/mcp/tools/instamart";
import { getSupabaseServiceClient } from "@/shared/supabase/server";
import { buildOrderSplit } from "@/features/feature-2/lib/cart";
import { diffConfirmedCartLines } from "@/features/feature-2/lib/cart-confirm";
import {
  canCancel,
  canEdit,
  canJoin,
  isPastClosesAt,
  validatePlacementItems,
} from "@/features/feature-2/lib/rules";
import type {
  Actor,
  CombinedOrderLine,
  CombinedOrderReview,
  CreateOrderInput,
  CreatedOrder,
  ItemRow,
  LockResult,
  MemberRow,
  OrderRow,
  PaidResult,
  PlaceOrderResult,
  TrackingResult,
  Vertical,
} from "@/features/feature-2/lib/types";
import {
  loadCatalog,
  resolveAddressId,
} from "@/features/feature-2/server/catalog";

type Db = ReturnType<typeof getSupabaseServiceClient>;

export class FeatureError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "FeatureError";
    this.code = code;
  }
}

function dbError(message: string): FeatureError {
  return new FeatureError("SERVER", message);
}

async function getOrderOrThrow(
  db: Db,
  orderId: string,
  actor: Actor,
): Promise<OrderRow> {
  const { data, error } = await db
    .from("group_orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw dbError(error.message);
  if (!data) throw new FeatureError("NOT_FOUND", "That group order does not exist.");
  const order = data as unknown as OrderRow;
  if (order.campus_id !== actor.campusId) {
    throw new FeatureError(
      "FORBIDDEN",
      "That group order belongs to another campus.",
    );
  }
  return order;
}

async function getMembers(db: Db, orderId: string): Promise<MemberRow[]> {
  const { data, error } = await db
    .from("group_order_members")
    .select("*")
    .eq("order_id", orderId);
  if (error) throw dbError(error.message);
  return (data ?? []) as unknown as MemberRow[];
}

async function getItems(db: Db, orderId: string): Promise<ItemRow[]> {
  const { data, error } = await db
    .from("group_order_items")
    .select("*")
    .eq("order_id", orderId);
  if (error) throw dbError(error.message);
  return (data ?? []) as unknown as ItemRow[];
}

async function requireMembership(
  db: Db,
  orderId: string,
  actor: Actor,
): Promise<void> {
  const { data, error } = await db
    .from("group_order_members")
    .select("user_id")
    .eq("order_id", orderId)
    .eq("user_id", actor.profileId)
    .maybeSingle();
  if (error) throw dbError(error.message);
  if (!data) {
    throw new FeatureError(
      "NOT_MEMBER",
      "Join the order before adding or changing items.",
    );
  }
}

function assertHost(order: OrderRow, actor: Actor): void {
  if (order.host_id !== actor.profileId) {
    throw new FeatureError("FORBIDDEN", "Only the host can do that.");
  }
}

/**
 * Idempotent lock. Postgres is authoritative: only an OPEN order whose
 * closes_at has passed can advance to LOCKED, once.
 */
export async function lockOrderIfExpired(
  db: Db,
  orderId: string,
  now = Date.now(),
): Promise<LockResult> {
  const nowIso = new Date(now).toISOString();
  const { data, error } = await db
    .from("group_orders")
    .update({ status: "LOCKED", locked_at: nowIso })
    .eq("id", orderId)
    .eq("status", "OPEN")
    .lte("closes_at", nowIso)
    .select("id");
  if (error) throw dbError(error.message);
  const lockedNow = (data?.length ?? 0) > 0;

  const { data: current, error: currentError } = await db
    .from("group_orders")
    .select("status")
    .eq("id", orderId)
    .maybeSingle();
  if (currentError) throw dbError(currentError.message);
  const status = (current?.status as string | undefined) ?? "OPEN";
  if (status === "LOCKED") {
    // Idempotent repair: recomputing is safe because LOCKED blocks mutations.
    await persistShares(db, orderId);
  }
  return { locked: lockedNow, status };
}

/**
 * Freeze the split into group_order_members.share_paise. Safe to call twice.
 */
export async function persistShares(db: Db, orderId: string): Promise<void> {
  const { data: orderData, error: orderError } = await db
    .from("group_orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();
  if (orderError) throw dbError(orderError.message);
  if (!orderData) throw new FeatureError("NOT_FOUND", "Order not found.");
  const order = orderData as unknown as OrderRow;
  const [members, items] = await Promise.all([
    getMembers(db, orderId),
    getItems(db, orderId),
  ]);
  if (members.length === 0) return;

  const split = buildOrderSplit({
    members,
    items,
    hostId: order.host_id,
    deliveryFeePaise: order.delivery_fee_paise,
  });
  await Promise.all(
    split.members.map(async (member) => {
      const { error } = await db
        .from("group_order_members")
        .update({ share_paise: member.sharePaise })
        .eq("order_id", orderId)
        .eq("user_id", member.userId);
      if (error) throw dbError(error.message);
    }),
  );
}

export async function createOrderForActor(
  db: Db,
  actor: Actor,
  input: CreateOrderInput,
): Promise<CreatedOrder> {
  const catalog = await loadCatalog({
    vertical: input.vertical,
    storeId: input.storeId,
    storeName: input.storeName,
    addressId: input.addressId,
  });

  const now = Date.now();
  const closesAt = new Date(now + input.timerMinutes * 60_000).toISOString();
  const { data: orderData, error: orderError } = await db
    .from("group_orders")
    .insert({
      campus_id: actor.campusId,
      host_id: actor.profileId,
      vertical: input.vertical,
      store_id: catalog.storeId,
      store_name: catalog.storeName,
      delivery_location: input.deliveryLocation,
      delivery_fee_paise: input.deliveryFeePaise,
      swiggy_address_id: input.addressId ?? null,
      status: "OPEN",
      closes_at: closesAt,
    })
    .select("*")
    .single();
  if (orderError || !orderData) {
    throw dbError(orderError?.message ?? "Could not create the order.");
  }
  const order = orderData as unknown as OrderRow;

  const { error: memberError } = await db
    .from("group_order_members")
    .insert({ order_id: order.id, user_id: actor.profileId, share_paise: 0 });
  if (memberError) {
    await db.from("group_orders").delete().eq("id", order.id);
    throw dbError(`Could not add the host to the order: ${memberError.message}`);
  }

  let warning: string | undefined;
  if (input.initialItem) {
    const item = catalog.items.find(
      (entry) => entry.catalogItemId === input.initialItem?.catalogItemId,
    );
    if (!item) {
      warning =
        "The prefilled item was not in this store's catalog, so the order was created without it.";
    } else {
      const { error: itemError } = await db.from("group_order_items").insert({
        order_id: order.id,
        user_id: actor.profileId,
        catalog_item_id: item.catalogItemId,
        name: item.name,
        unit_price_paise: item.unitPricePaise,
        qty: 1,
        image_url: item.imageUrl ?? null,
      });
      if (itemError) {
        warning = `The order was created, but the prefilled item could not be added: ${itemError.message}`;
      }
    }
  }

  return { orderId: order.id, warning };
}

export async function joinOrderForActor(
  db: Db,
  actor: Actor,
  orderId: string,
): Promise<void> {
  const order = await getOrderOrThrow(db, orderId, actor);
  if (!canJoin(order)) {
    throw new FeatureError(
      "CLOSED",
      order.status === "OPEN"
        ? "The timer has expired; this order is locking."
        : "This order is no longer open for new members.",
    );
  }
  const { data: existing, error: existingError } = await db
    .from("group_order_members")
    .select("user_id")
    .eq("order_id", orderId)
    .eq("user_id", actor.profileId)
    .maybeSingle();
  if (existingError) throw dbError(existingError.message);
  if (existing) return;

  const { error } = await db.from("group_order_members").insert({
    order_id: orderId,
    user_id: actor.profileId,
    share_paise: 0,
  });
  if (error && error.code !== "23505") {
    throw dbError(`Could not join the order: ${error.message}`);
  }
}

export async function leaveOrderForActor(
  db: Db,
  actor: Actor,
  orderId: string,
): Promise<void> {
  const order = await getOrderOrThrow(db, orderId, actor);
  if (order.host_id === actor.profileId) {
    throw new FeatureError(
      "HOST",
      "The host cannot leave. Cancel the order instead.",
    );
  }
  if (!canEdit(order)) {
    throw new FeatureError(
      "LOCKED",
      "The cart is locked; members can no longer leave.",
    );
  }
  const { error: itemError } = await db
    .from("group_order_items")
    .delete()
    .eq("order_id", orderId)
    .eq("user_id", actor.profileId);
  if (itemError) throw dbError(itemError.message);
  const { error } = await db
    .from("group_order_members")
    .delete()
    .eq("order_id", orderId)
    .eq("user_id", actor.profileId);
  if (error) throw dbError(error.message);
}

type UntypedRpc = (
  fn: string,
  args: Record<string, unknown>,
) => PromiseLike<{
  data: unknown;
  error: { message: string } | null;
}>;

async function changeItemQtyRpc(
  db: Db,
  args: Record<string, unknown>,
): Promise<number> {
  const rpc = db.rpc.bind(db) as unknown as UntypedRpc;
  const { data, error } = await rpc("feature_2_change_item_qty", args);
  if (error) throw dbError(error.message);
  return typeof data === "number" ? data : 0;
}

export async function changeItemQtyForActor(
  db: Db,
  actor: Actor,
  input: {
    orderId: string;
    catalogItemId: string;
    delta: number;
  },
): Promise<number> {
  if (!Number.isInteger(input.delta) || input.delta === 0) {
    throw new FeatureError("VALIDATION", "Quantity change must be non-zero.");
  }
  if (Math.abs(input.delta) > 10) {
    throw new FeatureError("VALIDATION", "Change at most 10 units at a time.");
  }
  const order = await getOrderOrThrow(db, input.orderId, actor);
  if (!canEdit(order)) {
    throw new FeatureError(
      "LOCKED",
      "The cart is locked or the timer expired; items cannot change.",
    );
  }
  await requireMembership(db, input.orderId, actor);

  const catalog = await loadCatalog({
    vertical: order.vertical as Vertical,
    storeId: order.store_id,
    storeName: order.store_name,
  });
  const item = catalog.items.find(
    (entry) => entry.catalogItemId === input.catalogItemId,
  );
  if (!item) {
    throw new FeatureError(
      "STORE_MISMATCH",
      "That item is not from this order's store. Mixed-store carts are not allowed.",
    );
  }

  return changeItemQtyRpc(db, {
    p_order_id: input.orderId,
    p_user_id: actor.profileId,
    p_catalog_item_id: item.catalogItemId,
    p_name: item.name,
    p_unit_price_paise: item.unitPricePaise,
    p_image_url: item.imageUrl ?? null,
    p_delta: input.delta,
  });
}

export async function lockOrderForActor(
  db: Db,
  actor: Actor,
  orderId: string,
): Promise<LockResult> {
  const order = await getOrderOrThrow(db, orderId, actor);
  if (order.status === "OPEN" && order.host_user_id === actor.userId) {
    const { error } = await db
      .from("group_orders")
      .update({ closes_at: new Date().toISOString() })
      .eq("id", orderId)
      .eq("status", "OPEN");
    if (error) throw dbError(error.message);
  }
  return lockOrderIfExpired(db, orderId);
}

export async function sweepExpiredForActor(
  db: Db,
  actor: Actor,
): Promise<number> {  const nowIso = new Date().toISOString();
  const { data, error } = await db
    .from("group_orders")
    .select("id")
    .eq("campus_id", actor.campusId)
    .eq("status", "OPEN")
    .lte("closes_at", nowIso)
    .limit(50);
  if (error) throw dbError(error.message);
  let locked = 0;
  for (const row of data ?? []) {
    const result = await lockOrderIfExpired(db, row.id);
    if (result.locked) locked += 1;
  }
  return locked;
}

export async function markPaidForActor(
  db: Db,
  actor: Actor,
  orderId: string,
): Promise<PaidResult> {
  const order = await getOrderOrThrow(db, orderId, actor);
  if (order.status !== "LOCKED") {
    throw new FeatureError(
      "NOT_LOCKED",
      "Share confirmation opens after the cart locks.",
    );
  }
  await requireMembership(db, orderId, actor);
  await persistShares(db, orderId);

  const { data: memberData, error: memberError } = await db
    .from("group_order_members")
    .select("share_paise,paid_at")
    .eq("order_id", orderId)
    .eq("user_id", actor.profileId)
    .single();
  if (memberError || !memberData) {
    throw dbError(memberError?.message ?? "Membership not found.");
  }
  if (memberData.paid_at) {
    return {
      sharePaise: memberData.share_paise,
      paidAt: memberData.paid_at,
    };
  }

  const paidAt = new Date().toISOString();
  const paymentRef = `share-${randomUUID().slice(0, 8)}`;
  const { error } = await db
    .from("group_order_members")
    .update({ paid_at: paidAt, payment_ref: paymentRef })
    .eq("order_id", orderId)
    .eq("user_id", actor.profileId);
  if (error) throw dbError(error.message);
  return { sharePaise: memberData.share_paise, paidAt };
}

export async function cancelOrderForActor(
  db: Db,
  actor: Actor,
  orderId: string,
): Promise<void> {
  const order = await getOrderOrThrow(db, orderId, actor);
  assertHost(order, actor);
  if (!canCancel(order)) {
    throw new FeatureError(
      "STATE",
      "Only OPEN or LOCKED orders can be cancelled.",
    );
  }
  const { data, error } = await db
    .from("group_orders")
    .update({ status: "CANCELLED" })
    .eq("id", orderId)
    .in("status", ["OPEN", "LOCKED"])
    .select("id");
  if (error) throw dbError(error.message);
  if (!data || data.length === 0) {
    throw new FeatureError(
      "STATE",
      "This order can no longer be cancelled; refresh the page.",
    );
  }
}

/**
 * Builds and confirms the commerce provider's cart for a locked group order,
 * comparing it line by line against the group cart. Does not place the order;
 * used both for host review and for the final confirm-and-place step.
 */
async function confirmSwiggyCart(
  order: OrderRow,
  validation: {
    ok: true;
    lines: { catalogItemId: string; qty: number; unitPricePaise: number }[];
  },
  addressId: string,
): Promise<CombinedOrderReview> {
  const expectedItemTotal = validation.lines.reduce(
    (total, line) => total + line.unitPricePaise * line.qty,
    0,
  );
  const expectedQty = validation.lines.reduce(
    (total, line) => total + line.qty,
    0,
  );

  let cart: {
    items: Array<{
      name: string;
      qty: number;
      unitPricePaise: number;
      lineTotalPaise: number;
      menuItemId?: string;
      spinId?: string;
      skuId?: string;
    }>;
    itemTotalPaise: number;
    deliveryFeePaise: number;
    totalPaise: number;
    restaurantId?: string | null;
    restaurantName?: string | null;
  };
  let reviewLines: CombinedOrderLine[];

  if (order.vertical === "food") {
    await updateFoodCart({
      restaurantId: order.store_id,
      restaurantName: order.store_name,
      addressId,
      items: validation.lines.map((line) => ({
        menuItemId: line.catalogItemId,
        quantity: line.qty,
      })),
    });
    // Confirm the live cart before placing; the update response is not proof
    // of what Swiggy will actually charge.
    cart = await getFoodCart({
      addressId,
      restaurantName: order.store_name,
    });
    if (cart.restaurantId && cart.restaurantId !== order.store_id) {
      throw new FeatureError(
        "STORE_MISMATCH",
        `Swiggy's cart is bound to ${cart.restaurantName ?? "another restaurant"}, not ${order.store_name}. Nothing was placed; keep the order to one store.`,
      );
    }
    const confirmedQty = cart.items.reduce((total, item) => total + item.qty, 0);
    if (cart.itemTotalPaise !== expectedItemTotal || confirmedQty !== expectedQty) {
      throw new FeatureError(
        "PRICE_CHANGED",
        `Swiggy's confirmed cart is ${formatPaise(cart.itemTotalPaise)} for ${confirmedQty} item(s), not the expected ${formatPaise(expectedItemTotal)} for ${expectedQty}. Nothing was placed; re-add the items.`,
      );
    }
    const lineMismatch = diffConfirmedCartLines(
      validation.lines.map((line) => ({
        key: line.catalogItemId,
        qty: line.qty,
        unitPricePaise: line.unitPricePaise,
      })),
      cart.items.map((item) => ({
        key: item.menuItemId ?? "",
        qty: item.qty,
        lineTotalPaise: item.lineTotalPaise,
      })),
    );
    if (lineMismatch) {
      throw new FeatureError(
        "CART_MISMATCH",
        `Swiggy's confirmed cart does not match the group cart: ${lineMismatch}. Nothing was placed; re-add the items.`,
      );
    }
    reviewLines = cart.items.map((item) => ({
      name: item.name,
      qty: item.qty,
      unitPricePaise: item.unitPricePaise,
      lineTotalPaise: item.lineTotalPaise,
    }));
  } else {
    const catalog = await loadCatalog({
      vertical: order.vertical as Vertical,
      storeId: order.store_id,
      storeName: order.store_name,
    });
    const catalogById = new Map(
      catalog.items.map((item) => [item.catalogItemId, item]),
    );
    await updateInstamartCart({
      selectedAddressId: addressId,
      items: validation.lines.map((line) => {
        const item = catalogById.get(line.catalogItemId);
        if (!item?.spinId || !item.skuId) {
          throw new FeatureError(
            "CATALOG",
            "An Instamart variant is missing its spin/sku id. Re-add the item.",
          );
        }
        return {
          spinId: item.spinId,
          skuId: item.skuId,
          quantity: line.qty,
        };
      }),
    });
    cart = await getInstamartCart();
    const confirmedQty = cart.items.reduce((total, item) => total + item.qty, 0);
    if (cart.itemTotalPaise !== expectedItemTotal || confirmedQty !== expectedQty) {
      throw new FeatureError(
        "PRICE_CHANGED",
        `Swiggy's confirmed cart is ${formatPaise(cart.itemTotalPaise)} for ${confirmedQty} item(s), not the expected ${formatPaise(expectedItemTotal)} for ${expectedQty}. Nothing was placed; re-add the items.`,
      );
    }
    const lineMismatch = diffConfirmedCartLines(
      validation.lines.map((line) => {
        const item = catalogById.get(line.catalogItemId);
        return {
          key: `${item?.spinId ?? ""}:${item?.skuId ?? ""}`,
          qty: line.qty,
          unitPricePaise: line.unitPricePaise,
        };
      }),
      cart.items.map((item) => ({
        key: `${item.spinId}:${item.skuId}`,
        qty: item.qty,
        lineTotalPaise: item.lineTotalPaise,
      })),
    );
    if (lineMismatch) {
      throw new FeatureError(
        "CART_MISMATCH",
        `Swiggy's confirmed cart does not match the group cart: ${lineMismatch}. Nothing was placed; re-add the items.`,
      );
    }
    reviewLines = cart.items.map((item) => ({
      name: item.name,
      qty: item.qty,
      unitPricePaise: item.unitPricePaise,
      lineTotalPaise: item.lineTotalPaise,
    }));
  }

  return {
    storeName: order.store_name,
    vertical: order.vertical as Vertical,
    lines: reviewLines,
    itemTotalPaise: cart.itemTotalPaise,
    deliveryFeePaise: cart.deliveryFeePaise,
    totalPaise: cart.totalPaise,
    estimateNote:
      cart.deliveryFeePaise !== order.delivery_fee_paise
        ? `Swiggy's cart delivery charge is ${formatPaise(cart.deliveryFeePaise)}; the group split used the ${formatPaise(order.delivery_fee_paise)} estimate.`
        : undefined,
  };
}

/**
 * Review the confirmed Swiggy cart for a locked group order without placing.
 * The host uses this to see external items, charges and total before placing.
 */
export async function reviewCombinedOrderForActor(
  db: Db,
  actor: Actor,
  orderId: string,
): Promise<CombinedOrderReview> {
  let order = await getOrderOrThrow(db, orderId, actor);
  assertHost(order, actor);

  if (order.status === "OPEN" && isPastClosesAt(order.closes_at)) {
    await lockOrderIfExpired(db, orderId);
    order = await getOrderOrThrow(db, orderId, actor);
  }
  if (order.status !== "LOCKED") {
    throw new FeatureError(
      "NOT_LOCKED",
      "Lock the cart before reviewing the combined order.",
    );
  }

  const items = await getItems(db, orderId);
  if (items.length === 0) {
    throw new FeatureError("EMPTY", "Add at least one item before placing.");
  }

  await persistShares(db, orderId);

  const catalog = await loadCatalog({
    vertical: order.vertical as Vertical,
    storeId: order.store_id,
    storeName: order.store_name,
  });
  const validation = validatePlacementItems({
    orderStoreId: order.store_id,
    catalogStoreId: catalog.storeId,
    items,
    catalog: catalog.items,
  });
  if (!validation.ok) {
    throw new FeatureError(
      validation.priceMismatches ? "PRICE_CHANGED" : "STORE_MISMATCH",
      validation.reason,
    );
  }

  const addressId = order.swiggy_address_id ?? (await resolveAddressId());
  if (!addressId) {
    throw new FeatureError("ADDRESS_REQUIRED", "No saved Swiggy address available. Connect Swiggy first.");
  }
  return confirmSwiggyCart(order, validation, addressId);
}

/**
 * Confirm and place the combined order for a locked group order.
 * Re-confirms the cart immediately before placement, then records PLACED.
 */
export async function confirmCombinedOrderForActor(
  db: Db,
  actor: Actor,
  input: { orderId: string; allowUnpaid: boolean },
): Promise<PlaceOrderResult> {
  let order = await getOrderOrThrow(db, input.orderId, actor);
  assertHost(order, actor);

  if (order.status === "OPEN" && isPastClosesAt(order.closes_at)) {
    await lockOrderIfExpired(db, input.orderId);
    order = await getOrderOrThrow(db, input.orderId, actor);
  }
  if (order.status !== "LOCKED") {
    throw new FeatureError(
      "NOT_LOCKED",
      "Lock the cart before placing the combined order.",
    );
  }

  const [members, items] = await Promise.all([
    getMembers(db, input.orderId),
    getItems(db, input.orderId),
  ]);
  if (items.length === 0) {
    throw new FeatureError("EMPTY", "Add at least one item before placing.");
  }
  const unpaid = members.filter((member) => !member.paid_at);
  if (unpaid.length > 0 && !input.allowUnpaid) {
    const ids = unpaid.map((member) => member.user_id);
    const { data: names } = await db
      .from("profiles")
      .select("id,display_name")
      .in("id", ids);
    const label =
      (names ?? [])
        .map((profile) => profile.display_name)
        .join(", ") || `${unpaid.length} member(s)`;
    throw new FeatureError(
      "UNPAID",
      `${label} still need to confirm their share. Tick the visible override to place anyway.`,
    );
  }

  await persistShares(db, input.orderId);

  const catalog = await loadCatalog({
    vertical: order.vertical as Vertical,
    storeId: order.store_id,
    storeName: order.store_name,
  });
  const validation = validatePlacementItems({
    orderStoreId: order.store_id,
    catalogStoreId: catalog.storeId,
    items,
    catalog: catalog.items,
  });
  if (!validation.ok) {
    throw new FeatureError(
      validation.priceMismatches ? "PRICE_CHANGED" : "STORE_MISMATCH",
      validation.reason,
    );
  }

  const addressId = order.swiggy_address_id ?? (await resolveAddressId());
  if (!addressId) {
    throw new FeatureError("ADDRESS_REQUIRED", "No saved Swiggy address available. Connect Swiggy first.");
  }
  const review = await confirmSwiggyCart(order, validation, addressId);

  let swiggyOrderId: string;
  let statusText: string;
  let etaText: string | undefined;

  if (order.vertical === "food") {
    const placed = await placeFoodOrder({
      addressId,
      noteToRestaurant: "Campus group order",
    });
    swiggyOrderId = placed.orderId;
    statusText = placed.status;
    etaText = placed.etaText;
  } else {
    const placed = await checkoutInstamart({ addressId });
    swiggyOrderId = placed.orderId;
    statusText = placed.status;
    etaText = placed.etaText;
  }

  const placedAt = new Date().toISOString();
  const { data: updated, error: updateError } = await db
    .from("group_orders")
    .update({
      status: "PLACED",
      placed_at: placedAt,
      swiggy_order_id: swiggyOrderId,
    })
    .eq("id", input.orderId)
    .eq("status", "LOCKED")
    .select("id");
  if (updateError) {
    throw new FeatureError(
      "SERVER",
      `Swiggy returned order ${swiggyOrderId}, but recording it failed: ${updateError.message}`,
    );
  }
  if (!updated || updated.length === 0) {
    throw new FeatureError(
      "STATE",
      `Swiggy returned order ${swiggyOrderId}, but the order was already placed or changed.`,
    );
  }

  return {
    swiggyOrderId,
    statusText,
    itemTotalPaise: review.itemTotalPaise,
    deliveryFeePaise: review.deliveryFeePaise,
    totalPaise: review.totalPaise,
    etaText,
    estimateNote: review.estimateNote,
  };
}

export async function placeOrderForActor(
  db: Db,
  actor: Actor,
  input: { orderId: string; allowUnpaid: boolean },
): Promise<PlaceOrderResult> {
  return confirmCombinedOrderForActor(db, actor, input);
}

export async function trackOrderForActor(
  db: Db,
  actor: Actor,
  orderId: string,
): Promise<TrackingResult> {
  const order = await getOrderOrThrow(db, orderId, actor);
  await requireMembership(db, orderId, actor);
  if (order.status !== "PLACED" && order.status !== "COMPLETED") {
    throw new FeatureError(
      "STATE",
      "Delivery tracking starts after the combined order is placed.",
    );
  }
  if (!order.swiggy_order_id) {
    throw new FeatureError("STATE", "This order has no Swiggy order id yet.");
  }

  const status =
    order.vertical === "food"
      ? await getFoodDeliveryStatus({ orderId: order.swiggy_order_id })
      : await trackInstamartOrder({
          orderId: order.swiggy_order_id,
          lat: DEMO_CAMPUS.lat,
          lng: DEMO_CAMPUS.lng,
        });

  return {
    mode: getDemoModes().swiggy,
    statusText: status.statusText,
    etaText: status.etaText,
    delivered: status.delivered,
    cancelled: status.cancelled,
    deliveryBy: status.deliveryBy,
    pollIntervalSec: status.pollIntervalSec,
  };
}
