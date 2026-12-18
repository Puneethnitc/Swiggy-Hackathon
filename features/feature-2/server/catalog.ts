import { getMcpConfig } from "@/shared/config/env";
import { McpError } from "@/shared/mcp/errors";
import {
  getAddresses,
  getRestaurantMenu,
  searchDishes,
  searchRestaurants,
} from "@/shared/mcp/tools/food";
import { searchProducts } from "@/shared/mcp/tools/instamart";
import {
  DEMO_FOOD_STORES,
  DEMO_INSTAMART_STORE,
} from "@/features/feature-2/lib/fixtures";
import type {
  AddressOption,
  CatalogItem,
  DishHit,
  MenuSection,
  StoreCatalog,
  StoreOption,
  Vertical,
} from "@/features/feature-2/lib/types";

const DEFAULT_FOOD_QUERY = "biryani";
const DEFAULT_INSTAMART_QUERY = "snacks";
const MAX_STORES = 12;
const MAX_DISHES = 20;

/**
 * In-flight de-duplication: concurrent identical reads share one MCP call.
 * The Swiggy MCP wrappers already retry internally (retry: true) using
 * Swiggy's own Retry-After header, so we must NOT retry again here — doing so
 * multiplied attempts 3x3=9 and made every page load hang for 25-50s. We only
 * collapse concurrent duplicate calls (React Strict Mode double-mounts, the
 * order page fires several effects at once) so a single page load issues one
 * MCP call per distinct read instead of many. The entry is cleared on settle,
 * so sequential calls (including tests) each issue a fresh call.
 */
const inFlight = new Map<string, Promise<unknown>>();
const liveCache = new Map<string, { value: unknown; at: number }>();

const ADDRESS_CACHE_TTL_MS = 5 * 60 * 1000;
const CATALOG_CACHE_TTL_MS = 2 * 60 * 1000;

function dedupe<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inFlight.get(key);
  if (existing) return existing as Promise<T>;
  const promise = fn().finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, promise);
  return promise;
}

/**
 * Caches real Swiggy responses for a short TTL and falls back to the last
 * real response if Swiggy returns 429 (RATE_LIMITED). Never fabricates data:
 * if no real response has been cached yet, the 429 error still surfaces.
 */
async function cachedLive<T>(
  key: string,
  ttlMs: number,
  fn: () => Promise<T>,
): Promise<T> {
  const entry = liveCache.get(key);
  if (entry && Date.now() - entry.at < ttlMs) {
    return entry.value as T;
  }
  try {
    const value = await dedupe(key, fn);
    liveCache.set(key, { value, at: Date.now() });
    return value;
  } catch (error) {
    if (error instanceof McpError && error.code === "RATE_LIMITED" && entry) {
      return entry.value as T;
    }
    throw error;
  }
}

export function toMcpMessage(error: unknown): string {
  if (error instanceof McpError) {
    if (error.code === "RATE_LIMITED") {
      return "Swiggy is rate-limiting requests (429). Wait a few seconds and retry.";
    }
    if (error.code === "AUTH_REQUIRED") {
      return "Live Swiggy MCP needs an OAuth connection. Connect Swiggy from the order page.";
    }
    if (error.code === "TIMEOUT" || error.code === "UNAVAILABLE") {
      return "Swiggy did not respond. Check the connection and retry.";
    }
    return error.message;
  }
  return error instanceof Error ? error.message : "The store catalog failed.";
}

export async function listStores(
  vertical: Vertical,
  options: { addressId?: string; query?: string } = {},
): Promise<StoreOption[]> {
  if (vertical === "instamart") return [DEMO_INSTAMART_STORE];

  try {
    const addressId = options.addressId ?? (await resolveAddressId());
    const query = options.query?.trim() || DEFAULT_FOOD_QUERY;
    const result = await cachedLive(
      `searchRestaurants:${addressId}:${query}`,
      CATALOG_CACHE_TTL_MS,
      () => searchRestaurants({ query, addressId }),
    );
    const stores = result.restaurants
      .filter((restaurant) => restaurant.id !== "")
      .map((restaurant) => ({
        id: restaurant.id,
        name: restaurant.name,
        vertical: "food" as const,
        etaMinutes: restaurant.etaMinutes,
        imageUrl: restaurant.imageUrl ?? null,
        cuisines: restaurant.cuisines,
        avgRating: restaurant.avgRating,
        costForTwoPaise: restaurant.costForTwoPaise,
        offer: restaurant.offer ?? null,
        areaName: restaurant.areaName ?? null,
        distanceKm: restaurant.distanceKm,
      }))
      .slice(0, MAX_STORES);
    if (stores.length > 0) return stores;
  } catch (error) {
    if (getMcpConfig().mode === "live") throw error;
  }
  if (getMcpConfig().mode === "live") {
    throw new Error("Swiggy returned no campus restaurants right now.");
  }
  return DEMO_FOOD_STORES;
}

export async function loadCatalog(input: {
  vertical: Vertical;
  storeId: string;
  storeName?: string;
  addressId?: string;
}): Promise<StoreCatalog> {
  const addressId = input.addressId ?? (await resolveAddressId());

  if (input.vertical === "food") {
    const menu = await cachedLive(
      `getRestaurantMenu:${addressId ?? ""}:${input.storeId}`,
      CATALOG_CACHE_TTL_MS,
      () =>
        getRestaurantMenu({
          restaurantId: input.storeId,
          addressId,
        }),
    );
    if (menu.restaurant.id !== input.storeId) {
      throw new Error("Unknown restaurant. Pick a store from the list.");
    }
    const sections: MenuSection[] = menu.sections.map((section) => ({
      title: section.title,
      items: section.items.map((dish) => ({
        catalogItemId: dish.id,
        name: dish.name,
        unitPricePaise: dish.pricePaise,
        imageUrl: dish.imageUrl,
        description: dish.description,
        category: dish.category,
        isVeg: dish.isVeg,
        isBestseller: dish.isBestseller,
      })),
    }));
    const items = sections.flatMap((section) => section.items);
    if (items.length === 0) {
      throw new Error("This restaurant has no available items right now.");
    }
    return {
      storeId: input.storeId,
      storeName: menu.restaurant.name || input.storeName || "Restaurant",
      vertical: "food",
      sections,
      items,
    };
  }

  const products = await searchProducts({
    query: DEFAULT_INSTAMART_QUERY,
    addressId,
  });
  const items: CatalogItem[] = products.flatMap((product) =>
    product.variants
      .filter((variant) => variant.inStock && variant.pricePaise >= 0)
      .map((variant) => ({
        catalogItemId: variant.skuId || variant.spinId,
        name: `${product.name} · ${variant.label}`,
        unitPricePaise: variant.pricePaise,
        imageUrl: variant.imageUrl ?? product.imageUrl,
        variantLabel: variant.label,
        spinId: variant.spinId,
        skuId: variant.skuId,
      }))
      .filter((item) => item.catalogItemId !== ""),
  );
  if (items.length === 0) {
    throw new Error("The Instamart catalog is empty right now.");
  }
  return {
    storeId: input.storeId,
    storeName: input.storeName || DEMO_INSTAMART_STORE.name,
    vertical: "instamart",
    sections: [{ title: "All products", items }],
    items,
  };
}

export async function listSavedAddresses(): Promise<AddressOption[]> {
  const addresses = await cachedLive(
    "getAddresses",
    ADDRESS_CACHE_TTL_MS,
    () => getAddresses(),
  );
  return addresses
    .filter((address) => address.id !== "")
    .map((address) => ({
      id: address.id,
      label: address.label,
      addressLine: address.addressLine,
    }));
}

/**
 * The one address the UI needs: the first saved address. The full address
 * list stays server-side so extra addresses are never shipped to the browser.
 */
export async function primarySavedAddress(): Promise<AddressOption | null> {
  return (await listSavedAddresses())[0] ?? null;
}

export async function searchCampusDishes(
  query: string,
  addressId?: string,
): Promise<DishHit[]> {
  const resolvedAddressId =
    addressId ?? (await resolveAddressId());
  const dishes = await cachedLive(
    `searchDishes:${resolvedAddressId ?? ""}:${query.trim()}`,
    CATALOG_CACHE_TTL_MS,
    () =>
      searchDishes({
        query,
        addressId: resolvedAddressId,
      }),
  );
  return dishes
    .filter((dish) => dish.id !== "" && dish.restaurantId !== "")
    .slice(0, MAX_DISHES)
    .map((dish) => ({
      itemId: dish.id,
      name: dish.name,
      pricePaise: dish.pricePaise,
      storeId: dish.restaurantId,
      storeName: dish.restaurantName || "Restaurant",
      vertical: "food" as const,
      isVeg: dish.isVeg,
    }));
}

export async function resolveAddressId(): Promise<string | undefined> {
  try {
    const addresses = await cachedLive(
      "getAddresses",
      ADDRESS_CACHE_TTL_MS,
      () => getAddresses(),
    );
    const id = addresses[0]?.id;
    return id ?? undefined;
  } catch {
    return undefined;
  }
}