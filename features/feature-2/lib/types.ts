export type Vertical = "food" | "instamart";

export type OrderStatus =
  | "OPEN"
  | "LOCKED"
  | "PLACED"
  | "COMPLETED"
  | "CANCELLED";

export type LiveMode = "connecting" | "live" | "polling";

export interface Actor {
  profileId: string;
  campusId: string;
  campusName: string;
  displayName: string;
  email: string;
}

export interface StoreOption {
  id: string;
  name: string;
  vertical: Vertical;
  etaMinutes?: number;
  /** Rich MCP restaurant data (Food only). */
  imageUrl?: string | null;
  cuisines?: string[];
  avgRating?: number;
  costForTwoPaise?: number;
  offer?: string | null;
  areaName?: string | null;
  distanceKm?: number;
}

export interface CatalogItem {
  catalogItemId: string;
  name: string;
  unitPricePaise: number;
  imageUrl?: string | null;
  variantLabel?: string;
  spinId?: string;
  skuId?: string;
  description?: string | null;
  category?: string | null;
  isVeg?: boolean;
  isBestseller?: boolean;
}

export interface MenuSection {
  title: string;
  items: CatalogItem[];
}

export interface StoreCatalog {
  storeId: string;
  storeName: string;
  vertical: Vertical;
  sections: MenuSection[];
  /** Flat list of all items (used by validation/cart logic). */
  items: CatalogItem[];
}

export interface AddressOption {
  id: string;
  label: string;
  addressLine: string;
}

export interface DishHit {
  itemId: string;
  name: string;
  pricePaise: number;
  storeId: string;
  storeName: string;
  vertical: "food";
  isVeg?: boolean;
}

export interface TrackingResult {
  mode: "mock" | "live";
  statusText?: string;
  etaText?: string;
  delivered: boolean;
  cancelled: boolean;
  deliveryBy?: string;
  pollIntervalSec?: number;
}

export interface McpStatus {
  mode: "mock" | "live";
}

export interface McpConnectionStatus {
  mode: "mock" | "live";
  connected: boolean;
}

export interface CommerceContext {
  address: AddressOption | null;
  /** "empty" = Swiggy has no saved address (ask for one); "error" = the
   *  address lookup itself failed (rate limit, timeout) — not the same thing. */
  addressState: "ok" | "empty" | "error";
  mcp: McpConnectionStatus;
}

export interface StoreCatalog {
  storeId: string;
  storeName: string;
  vertical: Vertical;
  items: CatalogItem[];
}

export interface OrderRow {
  id: string;
  campus_id: string;
  host_id: string;
  vertical: string;
  store_id: string;
  store_name: string;
  delivery_location: string;
  delivery_fee_paise: number;
  status: string;
  closes_at: string;
  locked_at: string | null;
  placed_at: string | null;
  swiggy_order_id: string | null;
  swiggy_address_id: string | null;
  created_at: string;
}

export interface MemberRow {
  order_id: string;
  user_id: string;
  joined_at: string;
  paid_at: string | null;
  payment_ref: string | null;
  share_paise: number;
}

export interface ItemRow {
  id: string;
  order_id: string;
  user_id: string;
  catalog_item_id: string;
  name: string;
  unit_price_paise: number;
  qty: number;
  image_url: string | null;
  created_at: string;
}

export interface ProfileLite {
  id: string;
  display_name: string;
}

export interface OrderSnapshot {
  order: OrderRow;
  members: MemberRow[];
  items: ItemRow[];
  profiles: Record<string, string>;
}

export interface DiscoveryEntry {
  order: OrderRow;
  memberCount: number;
  itemCount: number;
  subtotalPaise: number;
  hostName: string;
}

export interface CreateOrderInput {
  vertical: Vertical;
  storeId: string;
  storeName?: string;
  deliveryLocation: string;
  timerMinutes: number;
  deliveryFeePaise: number;
  addressId?: string;
  initialItem?: { catalogItemId: string };
}

export interface CreatedOrder {
  orderId: string;
  warning?: string;
}

export interface LockResult {
  locked: boolean;
  status: string;
}

export interface PaidResult {
  sharePaise: number;
  paidAt: string;
}

export interface PlaceOrderResult {
  swiggyOrderId: string;
  statusText: string;
  itemTotalPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  etaText?: string;
  estimateNote?: string;
}

export interface CombinedOrderLine {
  name: string;
  qty: number;
  unitPricePaise: number;
  lineTotalPaise: number;
}

/**
 * The commerce provider's confirmed cart for a locked group order, shown to
 * the host for review before the combined order is placed.
 */
export interface CombinedOrderReview {
  storeName: string;
  vertical: Vertical;
  lines: CombinedOrderLine[];
  itemTotalPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  estimateNote?: string;
}

export type SessionResult =
  | {
      ok: true;
      actor: Actor;
      accessToken: string;
      refreshToken: string;
    }
  | {
      ok: false;
      reason: "no-campus-pass" | "no-supabase" | "error";
      message?: string;
    };

export type ActionResult<T> =
  | { ok: true; data: T; warning?: string }
  | { ok: false; error: string; code?: string };

export type SimpleResult = ActionResult<null>;
