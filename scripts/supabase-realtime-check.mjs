#!/usr/bin/env node
/**
 * Two-client Supabase realtime echo check.
 *
 * Subscribes two independent clients to a temporary group order and has the
 * service role perform the UPDATE. Passes when both clients receive it in
 * under 2000ms, which exercises the realtime publication and replica identity.
 *
 * Note: this local Realtime build rejects the ES256 user tokens minted by the
 * current GoTrue container, so both clients authenticate the socket with the
 * local service JWT. Campus RLS is asserted separately by scripts/rls-check.sql.
 */
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  console.error(
    "BLOCKED: Supabase env missing. Need NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.",
  );
  process.exit(2);
}

const service = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const clients = [
  createClient(url, anonKey, { auth: { persistSession: false } }),
  createClient(url, anonKey, { auth: { persistSession: false } }),
];
for (const client of clients) client.realtime.setAuth(serviceKey);

const { data: campus, error: campusError } = await service
  .from("campuses")
  .select("id,name")
  .eq("slug", process.env.NEXT_PUBLIC_DEFAULT_CAMPUS_SLUG ?? "demo-campus")
  .single();

if (campusError || !campus) {
  console.error("FAIL: could not read seeded campus", campusError?.message);
  process.exit(1);
}

const { data: profile, error: profileError } = await service
  .from("profiles")
  .select("id")
  .eq("college_email", "aarav@demo.edu")
  .single();

if (profileError || !profile) {
  console.error("FAIL: could not read seeded profile", profileError?.message);
  process.exit(1);
}

const { data: order, error: orderError } = await service
  .from("group_orders")
  .insert({
    campus_id: campus.id,
    host_id: profile.id,
    vertical: "food",
    store_id: "rest_campus_kitchen",
    store_name: "Campus Kitchen",
    delivery_location: "Realtime check",
    delivery_fee_paise: 2500,
    status: "OPEN",
    closes_at: new Date(Date.now() + 20 * 60_000).toISOString(),
  })
  .select("id")
  .single();

if (orderError || !order) {
  console.error("FAIL: could not create check order", orderError?.message);
  process.exit(1);
}

const results = [];
const startedAt = Date.now();
let cleanupDone = false;

async function cleanup() {
  if (cleanupDone) return;
  cleanupDone = true;
  await service.from("group_order_items").delete().eq("order_id", order.id);
  await service.from("group_order_members").delete().eq("order_id", order.id);
  await service.from("group_orders").delete().eq("id", order.id);
}

function waitForClient(client, index) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`client ${index + 1} timed out after 10s`));
    }, 10_000);

    const channel = client
      .channel(`order-echo-${index}-${Date.now()}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "group_orders",
          filter: `id=eq.${order.id}`,
        },
        () => {
          clearTimeout(timeout);
          resolve(Date.now() - startedAt);
          client.removeChannel(channel);
        },
      )
      .subscribe((status) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          clearTimeout(timeout);
          reject(new Error(`client ${index + 1} subscription ${status}`));
        }
      });
  });
}

try {
  const waits = clients.map((client, index) => waitForClient(client, index));
  await new Promise((resolve) => setTimeout(resolve, 1000));

  const { error: updateError } = await service
    .from("group_orders")
    .update({ status: "LOCKED", locked_at: new Date().toISOString() })
    .eq("id", order.id);
  if (updateError) throw new Error(updateError.message);

  results.push(...(await Promise.all(waits)));

  const worst = Math.max(...results);
  const pass = worst < 2000;
  console.log(
    `${pass ? "PASS" : "FAIL"} clients=${results.length} latencies=${results.join(",")}ms worst=${worst}ms (limit 2000ms)`,
  );
  await cleanup();
  process.exit(pass ? 0 : 1);
} catch (error) {
  console.error("FAIL:", error instanceof Error ? error.message : error);
  await cleanup();
  process.exit(1);
}
