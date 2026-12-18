"use server";

import { z } from "zod";
import { getDemoModes } from "@/shared/config/env";
import { getSupabaseServiceClient } from "@/shared/supabase/server";
import type {
  AddressOption,
  Actor,
  ActionResult,
  CommerceContext,
  CombinedOrderReview,
  CreateOrderInput,
  CreatedOrder,
  DishHit,
  LockResult,
  PaidResult,
  PlaceOrderResult,
  SessionResult,
  SimpleResult,
  StoreCatalog,
  StoreOption,
  McpConnectionStatus,
  TrackingResult,
  Vertical,
} from "@/features/feature-2/lib/types";
import {
  listStores,
  loadCatalog,
  primarySavedAddress,
  searchCampusDishes,
  toMcpMessage,
} from "@/features/feature-2/server/catalog";
import { createAddress } from "@/shared/mcp/tools/food";
import { readStoredTokens } from "@/shared/mcp/oauth";
import { ensureActorSession, resolveActor } from "@/features/feature-2/server/session";
import {
  FeatureError,
  cancelOrderForActor,
  changeItemQtyForActor,
  createOrderForActor,
  joinOrderForActor,
  leaveOrderForActor,
  lockOrderForActor,
  markPaidForActor,
  placeOrderForActor,
  reviewCombinedOrderForActor,
  sweepExpiredForActor,
  trackOrderForActor,
} from "@/features/feature-2/server/orders";

type Db = ReturnType<typeof getSupabaseServiceClient>;

const idSchema = z.string().regex(/^[A-Za-z0-9_.:-]{1,100}$/);
const uuidSchema = z.string().uuid();
const verticalSchema = z.enum(["food", "instamart"]);

const createOrderSchema = z.object({
  vertical: verticalSchema,
  storeId: idSchema,
  storeName: z.string().trim().max(120).optional(),
  deliveryLocation: z.string().trim().min(5).max(200),
  timerMinutes: z.union([z.literal(15), z.literal(20), z.literal(30)]),
  deliveryFeePaise: z.number().int().min(0).max(100_000),
  addressId: idSchema.optional(),
  initialItem: z
    .object({ catalogItemId: idSchema })
    .optional(),
});

const catalogSchema = z.object({
  vertical: verticalSchema,
  storeId: idSchema,
  storeName: z.string().trim().max(120).optional(),
  addressId: idSchema.optional(),
});

const storeSearchSchema = z.object({
  addressId: idSchema.optional(),
  query: z.string().trim().min(2).max(60).optional(),
});

const dishSearchSchema = z.object({
  query: z.string().trim().min(2).max(60),
  addressId: idSchema.optional(),
});

const createAddressSchema = z.object({
  fullAddress: z.string().trim().min(10).max(300),
  city: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().regex(/^[1-9][0-9]{5}$/),
  addressCategory: z.enum([
    "HOME",
    "WORK",
    "OFFICE",
    "FRIENDS_AND_FAMILY",
    "OTHER",
  ]),
  addressTag: z.string().trim().max(40).optional(),
  userName: z.string().trim().min(2).max(80),
  userPhone: z.string().trim().regex(/^[6-9][0-9]{9}$/),
});

const qtySchema = z.object({
  orderId: uuidSchema,
  catalogItemId: idSchema,
  delta: z.number().int().min(-10).max(10).refine((value) => value !== 0),
});

const placeSchema = z.object({
  orderId: uuidSchema,
  allowUnpaid: z.boolean(),
});

function validationError<T>(error: z.ZodError): ActionResult<T> {
  const first = error.issues[0];
  return {
    ok: false,
    code: "VALIDATION",
    error: first?.message ?? "Check the form values and try again.",
  };
}

async function withActor<T>(
  run: (actor: Actor, db: Db) => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    const actor = await resolveActor();
    if (!actor) {
      return {
        ok: false,
        code: "NO_PASS",
        error: "Sign in with a campus pass to use group orders.",
      };
    }
    const db = getSupabaseServiceClient();
    return { ok: true, data: await run(actor, db) };
  } catch (error) {
    if (error instanceof FeatureError) {
      return { ok: false, code: error.code, error: error.message };
    }
    return { ok: false, code: "ERROR", error: toMcpMessage(error) };
  }
}

export async function ensureSession(): Promise<SessionResult> {
  return ensureActorSession();
}

export async function getCommerceContextAction(): Promise<
  ActionResult<CommerceContext>
> {
  return withActor(async () => {
    const tokens = await readStoredTokens();
    let address: AddressOption | null = null;
    let addressState: "ok" | "empty" | "error" = "ok";
    try {
      address = await primarySavedAddress();
      addressState = address ? "ok" : "empty";
    } catch {
      // Address lookup may fail if Swiggy is rate-limiting; that's OK,
      // we still want to show the MCP connection status.
      addressState = "error";
    }
    return {
      address,
      addressState,
      mcp: {
        mode: getDemoModes().swiggy,
        connected: getDemoModes().swiggy === "live" && !!tokens,
      },
    };
  });
}

export async function getMcpConnectionStatusAction(): Promise<
  ActionResult<McpConnectionStatus>
> {
  return withActor(async () => {
    const tokens = await readStoredTokens();
    return {
      mode: getDemoModes().swiggy,
      connected: getDemoModes().swiggy === "live" && !!tokens,
    };
  });
}

/**
 * Create a saved delivery address on the connected Swiggy account. Needed when
 * the account has none yet (get_addresses returns total 0 /
 * resolutionSource "no_saved_address"): Swiggy's create_address tool takes
 * the parsed address pieces plus the account holder name + phone.
 */
export async function createAddressAction(
  input: unknown,
): Promise<ActionResult<{ addressId: string }>> {
  const parsed = createAddressSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error);

  return withActor(async () => {
    const tokens = await readStoredTokens();
    if (getDemoModes().swiggy === "live" && !tokens) {
      throw new FeatureError(
        "AUTH_REQUIRED",
        "Connect Swiggy before adding a delivery address.",
      );
    }
    // The Swiggy docs make the client parse the full address: the first line
    // is the street/building, the remainder is apartment/floor detail.
    const parts = parsed.data.fullAddress
      .split(/,\s*|\n/)
      .map((part) => part.trim())
      .filter(Boolean);
    const [addressLine = parsed.data.fullAddress, ...rest] = parts;
    const addressId = await createAddress({
      ...parsed.data,
      addressLine,
      addressLine2: rest.join(", "),
    });
    return { addressId };
  });
}

export async function listStoresAction(
  vertical: Vertical,
  options: { addressId?: string; query?: string } = {},
): Promise<ActionResult<StoreOption[]>> {
  const parsedVertical = verticalSchema.safeParse(vertical);
  const parsedOptions = storeSearchSchema.safeParse(options);
  if (!parsedVertical.success || !parsedOptions.success) {
    return { ok: false, code: "VALIDATION", error: "Pick Food or Instamart." };
  }
  return withActor(async () =>
    listStores(parsedVertical.data, parsedOptions.data),
  );
}

export async function searchDishesAction(input: {
  query: string;
  addressId?: string;
}): Promise<ActionResult<DishHit[]>> {
  const parsed = dishSearchSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      code: "VALIDATION",
      error: "Enter at least 2 characters to search Swiggy dishes.",
    };
  }
  return withActor(async () =>
    searchCampusDishes(parsed.data.query, parsed.data.addressId),
  );
}

export async function getCatalogAction(input: {
  vertical: Vertical;
  storeId: string;
  storeName?: string;
}): Promise<ActionResult<StoreCatalog>> {
  const parsed = catalogSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION", error: "That store is invalid." };
  }
  return withActor(async () => loadCatalog(parsed.data));
}

export async function createOrderAction(
  input: CreateOrderInput,
): Promise<ActionResult<CreatedOrder>> {
  const parsed = createOrderSchema.safeParse(input);
  if (!parsed.success) {
    return validationError<CreatedOrder>(parsed.error);
  }
  return withActor(async (actor, db) =>
    createOrderForActor(db, actor, parsed.data as CreateOrderInput),
  );
}

export async function joinOrderAction(
  orderId: string,
): Promise<SimpleResult> {
  const parsed = uuidSchema.safeParse(orderId);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION", error: "That order link is invalid." };
  }
  return withActor(async (actor, db) => {
    await joinOrderForActor(db, actor, parsed.data);
    return null;
  });
}

export async function leaveOrderAction(
  orderId: string,
): Promise<SimpleResult> {
  const parsed = uuidSchema.safeParse(orderId);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION", error: "That order link is invalid." };
  }
  return withActor(async (actor, db) => {
    await leaveOrderForActor(db, actor, parsed.data);
    return null;
  });
}

export async function changeItemQtyAction(input: {
  orderId: string;
  catalogItemId: string;
  delta: number;
}): Promise<ActionResult<number>> {
  const parsed = qtySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION", error: "That quantity change is invalid." };
  }
  return withActor(async (actor, db) =>
    changeItemQtyForActor(db, actor, parsed.data),
  );
}

export async function lockOrderAction(
  orderId: string,
): Promise<ActionResult<LockResult>> {
  const parsed = uuidSchema.safeParse(orderId);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION", error: "That order link is invalid." };
  }
  return withActor(async (actor, db) =>
    lockOrderForActor(db, actor, parsed.data),
  );
}

export async function sweepExpiredAction(): Promise<ActionResult<number>> {
  return withActor(async (actor, db) => sweepExpiredForActor(db, actor));
}

export async function markPaidAction(
  orderId: string,
): Promise<ActionResult<PaidResult>> {
  const parsed = uuidSchema.safeParse(orderId);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION", error: "That order link is invalid." };
  }
  return withActor(async (actor, db) =>
    markPaidForActor(db, actor, parsed.data),
  );
}

export async function cancelOrderAction(
  orderId: string,
): Promise<SimpleResult> {
  const parsed = uuidSchema.safeParse(orderId);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION", error: "That order link is invalid." };
  }
  return withActor(async (actor, db) => {
    await cancelOrderForActor(db, actor, parsed.data);
    return null;
  });
}

export async function placeOrderAction(input: {
  orderId: string;
  allowUnpaid: boolean;
}): Promise<ActionResult<PlaceOrderResult>> {
  const parsed = placeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION", error: "That placement request is invalid." };
  }
  return withActor(async (actor, db) =>
    placeOrderForActor(db, actor, parsed.data),
  );
}

export async function reviewCombinedOrderAction(
  orderId: string,
): Promise<ActionResult<CombinedOrderReview>> {
  const parsed = uuidSchema.safeParse(orderId);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION", error: "That order link is invalid." };
  }
  return withActor(async (actor, db) =>
    reviewCombinedOrderForActor(db, actor, parsed.data),
  );
}

export async function trackOrderAction(
  orderId: string,
): Promise<ActionResult<TrackingResult>> {
  const parsed = uuidSchema.safeParse(orderId);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION", error: "That order link is invalid." };
  }
  return withActor(async (actor, db) =>
    trackOrderForActor(db, actor, parsed.data),
  );
}
