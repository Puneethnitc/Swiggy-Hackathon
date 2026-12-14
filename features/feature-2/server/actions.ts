"use server";

import { z } from "zod";
import { getSupabaseServiceClient } from "@/shared/supabase/server";
import type {
  Actor,
  ActionResult,
  CreateOrderInput,
  CreatedOrder,
  LockResult,
  PaidResult,
  PlaceOrderResult,
  SessionResult,
  SimpleResult,
  StoreCatalog,
  StoreOption,
  Vertical,
} from "@/features/feature-2/lib/types";
import {
  listStores,
  loadCatalog,
  toMcpMessage,
} from "@/features/feature-2/server/catalog";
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
  sweepExpiredForActor,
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
  initialItem: z
    .object({ catalogItemId: idSchema })
    .optional(),
});

const catalogSchema = z.object({
  vertical: verticalSchema,
  storeId: idSchema,
  storeName: z.string().trim().max(120).optional(),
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

export async function listStoresAction(
  vertical: Vertical,
): Promise<ActionResult<StoreOption[]>> {
  const parsed = verticalSchema.safeParse(vertical);
  if (!parsed.success) {
    return { ok: false, code: "VALIDATION", error: "Pick Food or Instamart." };
  }
  return withActor(async () => listStores(parsed.data));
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
