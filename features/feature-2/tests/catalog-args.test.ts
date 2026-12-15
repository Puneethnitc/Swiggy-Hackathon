import { beforeEach, describe, expect, it, vi } from "vitest";

vi.stubEnv("SWIGGY_MCP_MODE", "mock");

vi.mock("@/shared/mcp/tools/food", () => ({
  getAddresses: vi.fn(),
  getRestaurantMenu: vi.fn(),
  searchDishes: vi.fn(),
  searchRestaurants: vi.fn(),
}));
vi.mock("@/shared/mcp/tools/instamart", () => ({
  searchProducts: vi.fn(),
}));

import {
  getAddresses,
  getRestaurantMenu,
  searchDishes,
  searchRestaurants,
} from "@/shared/mcp/tools/food";
import { searchProducts } from "@/shared/mcp/tools/instamart";
import {
  listSavedAddresses,
  listStores,
  loadCatalog,
  searchCampusDishes,
} from "@/features/feature-2/server/catalog";

const ADDRESS_ID = "addr_campus_hostel_a";
const FOOD_STORE = "rest_campus_kitchen";

beforeEach(() => {
  vi.resetAllMocks();
  (getAddresses as ReturnType<typeof vi.fn>).mockResolvedValue([
    { id: ADDRESS_ID, label: "Hostel A", addressLine: "Hostel Block A" },
  ]);
});

describe("MCP wrapper argument contract", () => {
  it("listSavedAddresses calls getAddresses with no arguments", async () => {
    await listSavedAddresses();
    expect(getAddresses).toHaveBeenCalledTimes(1);
    expect(getAddresses).toHaveBeenCalledWith();
  });

  it("listStores calls searchRestaurants with non-empty query and addressId", async () => {
    (searchRestaurants as ReturnType<typeof vi.fn>).mockResolvedValue({
      restaurants: [
        { id: FOOD_STORE, name: "Campus Kitchen", etaMinutes: 14 },
      ],
    });
    await listStores("food", { addressId: ADDRESS_ID, query: "biryani" });
    expect(searchRestaurants).toHaveBeenCalledTimes(1);
    expect(searchRestaurants).toHaveBeenCalledWith({
      query: "biryani",
      addressId: ADDRESS_ID,
    });
  });

  it("listStores falls back to resolveAddressId (getAddresses) when no addressId", async () => {
    (searchRestaurants as ReturnType<typeof vi.fn>).mockResolvedValue({
      restaurants: [
        { id: FOOD_STORE, name: "Campus Kitchen", etaMinutes: 14 },
      ],
    });
    await listStores("food", { query: "biryani" });
    expect(getAddresses).toHaveBeenCalled();
    expect(searchRestaurants).toHaveBeenCalledWith({
      query: "biryani",
      addressId: ADDRESS_ID,
    });
  });

  it("loadCatalog food menu passes addressId to getRestaurantMenu", async () => {
    (getRestaurantMenu as ReturnType<typeof vi.fn>).mockResolvedValue({
      restaurant: { id: FOOD_STORE, name: "Campus Kitchen" },
      sections: [{ items: [{ id: "item_1", name: "Dish", pricePaise: 100 }] }],
    });
    await loadCatalog({
      vertical: "food",
      storeId: FOOD_STORE,
      addressId: ADDRESS_ID,
    });
    expect(getRestaurantMenu).toHaveBeenCalledTimes(1);
    expect(getRestaurantMenu).toHaveBeenCalledWith({
      restaurantId: FOOD_STORE,
      addressId: ADDRESS_ID,
    });
  });

  it("searchCampusDishes passes non-empty query and addressId to searchDishes", async () => {
    (searchDishes as ReturnType<typeof vi.fn>).mockResolvedValue([
      {
        id: "item_1",
        name: "Paneer",
        pricePaise: 110,
        restaurantId: FOOD_STORE,
        restaurantName: "Campus Kitchen",
        isVeg: true,
      },
    ]);
    await searchCampusDishes("paneer", ADDRESS_ID);
    expect(searchDishes).toHaveBeenCalledTimes(1);
    expect(searchDishes).toHaveBeenCalledWith({
      query: "paneer",
      addressId: ADDRESS_ID,
    });
  });

  it("loadCatalog Instamart passes non-default query and addressId to searchProducts", async () => {
    (searchProducts as ReturnType<typeof vi.fn>).mockResolvedValue([
      {
        name: "Snack",
        variants: [
          { spinId: "s1", skuId: "k1", label: "L", pricePaise: 60, inStock: true },
        ],
      },
    ]);
    await loadCatalog({
      vertical: "instamart",
      storeId: "store_campus_instamart",
      addressId: ADDRESS_ID,
    });
    expect(searchProducts).toHaveBeenCalledTimes(1);
    expect(searchProducts).toHaveBeenCalledWith({
      query: "snacks",
      addressId: ADDRESS_ID,
    });
  });
});
