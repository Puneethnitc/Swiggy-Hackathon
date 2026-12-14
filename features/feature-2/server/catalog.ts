import { getMcpConfig } from "@/shared/config/env";
import { McpError } from "@/shared/mcp/errors";
import {
  getAddresses,
  getRestaurantMenu,
  searchRestaurants,
} from "@/shared/mcp/tools/food";
import { searchProducts } from "@/shared/mcp/tools/instamart";
import {
  DEMO_FOOD_STORES,
  DEMO_INSTAMART_STORE,
} from "@/features/feature-2/lib/fixtures";
import type {
  CatalogItem,
  StoreCatalog,
  StoreOption,
  Vertical,
} from "@/features/feature-2/lib/types";

export function toMcpMessage(error: unknown): string {
  if (error instanceof McpError) {
    if (error.code === "RATE_LIMITED") {
      return "Swiggy is rate-limiting the demo (429). Wait a few seconds and retry.";
    }
    if (error.code === "AUTH_REQUIRED") {
      return "Live Swiggy MCP needs an OAuth token. Keep SWIGGY_MCP_MODE=mock for the demo.";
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
): Promise<StoreOption[]> {
  if (vertical === "instamart") return [DEMO_INSTAMART_STORE];

  try {
    const result = await searchRestaurants({ query: "" });
    const stores = result.restaurants.map((restaurant) => ({
      id: restaurant.id,
      name: restaurant.name,
      vertical: "food" as const,
      etaMinutes: restaurant.etaMinutes,
    }));
    if (stores.length > 0) return stores;
  } catch (error) {
    if (getMcpConfig().mode === "live") throw error;
  }
  return DEMO_FOOD_STORES;
}

export async function loadCatalog(input: {
  vertical: Vertical;
  storeId: string;
  storeName?: string;
}): Promise<StoreCatalog> {
  if (input.vertical === "food") {
    const menu = await getRestaurantMenu({ restaurantId: input.storeId });
    if (menu.restaurant.id !== input.storeId) {
      throw new Error("Unknown restaurant. Pick a store from the list.");
    }
    const items: CatalogItem[] = menu.sections.flatMap((section) =>
      section.items.map((dish) => ({
        catalogItemId: dish.id,
        name: dish.name,
        unitPricePaise: dish.pricePaise,
        imageUrl: dish.imageUrl,
      })),
    );
    if (items.length === 0) {
      throw new Error("This restaurant has no available items right now.");
    }
    return {
      storeId: input.storeId,
      storeName: menu.restaurant.name || input.storeName || "Restaurant",
      vertical: "food",
      items,
    };
  }

  const products = await searchProducts({ query: "" });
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
    items,
  };
}

export async function resolveAddressId(): Promise<string> {
  const addresses = await getAddresses();
  const id = addresses[0]?.id;
  if (!id) {
    throw new Error("No saved campus address is available for placement.");
  }
  return id;
}
