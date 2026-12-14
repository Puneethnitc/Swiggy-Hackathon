import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  getSupabaseServiceClient,
} from "@/shared/supabase/server";
import { lockOrderIfExpired } from "@/features/feature-2/server/orders";

/**
 * Loads the repo's local .env.local for the integration test. Vitest does not
 * load Next's env files, and the service client reads process.env lazily.
 */
function loadLocalEnv(): void {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return;
  }
  try {
    const text = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
    for (const rawLine of text.split("\n")) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const separator = line.indexOf("=");
      if (separator < 1) continue;
      const key = line.slice(0, separator).trim();
      const value = line.slice(separator + 1).trim();
      if (!process.env[key]) process.env[key] = value;
    }
  } catch {
    // The suite skips below when local Supabase is not configured.
  }
}

loadLocalEnv();

const configured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
);

type Db = ReturnType<typeof getSupabaseServiceClient>;

describe.skipIf(!configured)("lockOrderIfExpired against local Supabase", () => {
  let db: Db;
  let campusId: string;
  let hostId: string;
  const createdOrderIds: string[] = [];

  beforeAll(async () => {
    db = getSupabaseServiceClient();
    const { data: profile, error } = await db
      .from("profiles")
      .select("id,campus_id")
      .limit(1)
      .maybeSingle();
    if (error || !profile) {
      throw new Error(
        `Seed a profile before running the lock test: ${error?.message ?? "none found"}. Run npx supabase db reset.`,
      );
    }
    campusId = profile.campus_id;
    hostId = profile.id;
  });

  afterAll(async () => {
    if (createdOrderIds.length === 0) return;
    await db.from("group_orders").delete().in("id", createdOrderIds);
  });

  async function insertOrder(closesAt: string): Promise<string> {
    const { data, error } = await db
      .from("group_orders")
      .insert({
        campus_id: campusId,
        host_id: hostId,
        vertical: "food",
        store_id: "rest_campus_kitchen",
        store_name: "Campus Kitchen",
        delivery_location: "Hostel Block A (test)",
        delivery_fee_paise: 2500,
        status: "OPEN",
        closes_at: closesAt,
      })
      .select("id")
      .single();
    if (error || !data) {
      throw new Error(`Could not insert the lock test order: ${error?.message}`);
    }
    createdOrderIds.push(data.id);
    return data.id;
  }

  it("locks an expired OPEN order exactly once", async () => {
    const orderId = await insertOrder("2026-01-01T00:00:00.000Z");

    const first = await lockOrderIfExpired(db, orderId);
    expect(first).toEqual({ locked: true, status: "LOCKED" });

    const { data: afterFirst } = await db
      .from("group_orders")
      .select("status,locked_at")
      .eq("id", orderId)
      .single();
    expect(afterFirst?.status).toBe("LOCKED");
    expect(afterFirst?.locked_at).toBeTruthy();

    const second = await lockOrderIfExpired(db, orderId, Date.now() + 5_000);
    expect(second).toEqual({ locked: false, status: "LOCKED" });

    const { data: afterSecond } = await db
      .from("group_orders")
      .select("status,locked_at")
      .eq("id", orderId)
      .single();
    expect(afterSecond?.status).toBe("LOCKED");
    expect(afterSecond?.locked_at).toBe(afterFirst?.locked_at);
  });

  it("does not lock an OPEN order before closes_at", async () => {
    const orderId = await insertOrder(
      new Date(Date.now() + 10 * 60_000).toISOString(),
    );

    const result = await lockOrderIfExpired(db, orderId);
    expect(result).toEqual({ locked: false, status: "OPEN" });

    const { data } = await db
      .from("group_orders")
      .select("status,locked_at")
      .eq("id", orderId)
      .single();
    expect(data?.status).toBe("OPEN");
    expect(data?.locked_at).toBeNull();
  });

  it("does not regress a cancelled order back to LOCKED", async () => {
    const orderId = await insertOrder("2026-01-01T00:00:00.000Z");
    await db
      .from("group_orders")
      .update({ status: "CANCELLED" })
      .eq("id", orderId);

    const result = await lockOrderIfExpired(db, orderId);
    expect(result).toEqual({ locked: false, status: "CANCELLED" });

    const { data } = await db
      .from("group_orders")
      .select("status")
      .eq("id", orderId)
      .single();
    expect(data?.status).toBe("CANCELLED");
  });
});
