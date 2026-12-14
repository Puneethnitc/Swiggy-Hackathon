import { describe, expect, it, vi } from "vitest";

vi.stubEnv("SWIGGY_MCP_MODE", "mock");

import {
  listSavedAddresses,
  listStores,
  loadCatalog,
  searchCampusDishes,
} from "@/features/feature-2/server/catalog";

describe("feature-2 MCP catalog contract", () => {
  it("resolves a saved Swiggy address", async () => {
    const addresses = await listSavedAddresses();
    expect(addresses.length).toBeGreaterThan(0);
    expect(addresses[0]?.id).toBeTruthy();
    expect(addresses[0]?.addressLine).toBeTruthy();
  });

  it("lists Food stores from one address-scoped, non-empty search", async () => {
    const addressId = (await listSavedAddresses())[0]?.id;
    const stores = await listStores("food", {
      addressId,
      query: "biryani",
    });
    expect(stores.length).toBeGreaterThan(0);
    expect(stores.length).toBeLessThanOrEqual(12);
    expect(new Set(stores.map((store) => store.id)).size).toBe(stores.length);
    expect(stores.every((store) => store.vertical === "food")).toBe(true);
  });

  it("maps campus dish search results onto store and item ids", async () => {
    const addressId = (await listSavedAddresses())[0]?.id;
    const dishes = await searchCampusDishes("paneer", addressId);
    expect(dishes.length).toBeGreaterThan(0);
    for (const dish of dishes) {
      expect(dish.vertical).toBe("food");
      expect(dish.itemId).toBeTruthy();
      expect(dish.storeId).toBeTruthy();
      expect(dish.pricePaise).toBeGreaterThanOrEqual(0);
    }
  });

  it("loads a Food menu through the address-scoped catalog call", async () => {
    const addressId = (await listSavedAddresses())[0]?.id;
    const catalog = await loadCatalog({
      vertical: "food",
      storeId: "rest_campus_kitchen",
      addressId,
    });
    expect(catalog.storeId).toBe("rest_campus_kitchen");
    expect(catalog.items.length).toBeGreaterThan(0);
    expect(
      new Set(catalog.items.map((item) => item.catalogItemId)).size,
    ).toBe(catalog.items.length);
  });

  it("loads Instamart variants from a non-empty product search", async () => {
    const addressId = (await listSavedAddresses())[0]?.id;
    const catalog = await loadCatalog({
      vertical: "instamart",
      storeId: "store_campus_instamart",
      addressId,
    });
    expect(catalog.items.length).toBeGreaterThan(0);
    expect(catalog.items.every((item) => item.spinId && item.skuId)).toBe(true);
  });
});
