import { sumPaise } from "@/shared/lib/money";
import { getSupabaseBrowserClient } from "@/shared/supabase/browser";
import type {
  DiscoveryEntry,
  ItemRow,
  MemberRow,
  OrderRow,
  OrderSnapshot,
  ProfileLite,
  Vertical,
} from "@/features/feature-2/lib/types";

export interface DiscoveryFilters {
  vertical?: Vertical;
  storeId?: string;
}

export async function fetchDiscovery(
  campusId: string,
  filters: DiscoveryFilters = {},
): Promise<DiscoveryEntry[]> {
  const sb = getSupabaseBrowserClient();
  let query = sb
    .from("group_orders")
    .select("*")
    .eq("campus_id", campusId)
    .in("status", ["OPEN", "LOCKED"])
    .order("closes_at", { ascending: true });

  if (filters.vertical) query = query.eq("vertical", filters.vertical);
  if (filters.storeId) query = query.eq("store_id", filters.storeId);

  const { data: orderData, error: orderError } = await query;
  if (orderError) {
    throw new Error(`Could not load campus orders: ${orderError.message}`);
  }
  const orders = (orderData ?? []) as unknown as OrderRow[];
  if (orders.length === 0) return [];

  const orderIds = orders.map((order) => order.id);
  const [{ data: memberData, error: memberError }, { data: itemData, error: itemError }] =
    await Promise.all([
      sb
        .from("group_order_members")
        .select("order_id,user_id")
        .in("order_id", orderIds),
      sb
        .from("group_order_items")
        .select("order_id,unit_price_paise,qty")
        .in("order_id", orderIds),
    ]);
  if (memberError) throw new Error(memberError.message);
  if (itemError) throw new Error(itemError.message);

  const members = (memberData ?? []) as Array<{
    order_id: string;
    user_id: string;
  }>;
  const items = (itemData ?? []) as Array<{
    order_id: string;
    unit_price_paise: number;
    qty: number;
  }>;

  const hostIds = Array.from(new Set(orders.map((order) => order.host_id)));
  const { data: profileData } = await sb
    .from("profiles")
    .select("id,display_name")
    .in("id", hostIds);
  const hostNames = new Map(
    ((profileData ?? []) as ProfileLite[]).map((profile) => [
      profile.id,
      profile.display_name,
    ]),
  );

  return orders.map((order) => {
    const orderMembers = members.filter(
      (member) => member.order_id === order.id,
    );
    const orderItems = items.filter((item) => item.order_id === order.id);
    return {
      order,
      memberCount: orderMembers.length,
      itemCount: orderItems.reduce((count, item) => count + item.qty, 0),
      subtotalPaise: sumPaise(
        orderItems.map((item) => item.unit_price_paise * item.qty),
      ),
      hostName: hostNames.get(order.host_id) ?? "Campus host",
    };
  });
}

export async function fetchOrderSnapshot(
  orderId: string,
): Promise<OrderSnapshot | null> {
  const sb = getSupabaseBrowserClient();
  const { data: orderData, error: orderError } = await sb
    .from("group_orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();
  if (orderError) throw new Error(orderError.message);
  if (!orderData) return null;
  const order = orderData as unknown as OrderRow;

  const [{ data: memberData, error: memberError }, { data: itemData, error: itemError }] =
    await Promise.all([
      sb.from("group_order_members").select("*").eq("order_id", orderId),
      sb.from("group_order_items").select("*").eq("order_id", orderId),
    ]);
  if (memberError) throw new Error(memberError.message);
  if (itemError) throw new Error(itemError.message);

  const members = (memberData ?? []) as unknown as MemberRow[];
  const items = (itemData ?? []) as unknown as ItemRow[];
  const userIds = Array.from(
    new Set([order.host_id, ...members.map((member) => member.user_id)]),
  );
  const { data: profileData } = await sb
    .from("profiles")
    .select("id,display_name")
    .in("id", userIds);

  const profiles: Record<string, string> = {};
  for (const profile of (profileData ?? []) as ProfileLite[]) {
    profiles[profile.id] = profile.display_name;
  }

  return { order, members, items, profiles };
}
