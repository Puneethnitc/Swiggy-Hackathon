import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/shared/mcp/tools/food", () => ({
  getAddresses: vi.fn(),
  searchDishes: vi.fn(),
}));
vi.mock("@/shared/mcp/tools/instamart", () => ({
  searchProducts: vi.fn(),
}));
vi.mock("@/shared/mcp/tools/dineout", () => ({
  searchDineoutRestaurants: vi.fn(),
}));

import { getAddresses, searchDishes } from "@/shared/mcp/tools/food";
import { searchProducts } from "@/shared/mcp/tools/instamart";
import {
  fetchFoodRecommendations,
  fetchInstamartRecommendations,
} from "@/features/feature-3/server/recommendations";
import { resetSwiggyAddressCache } from "@/features/feature-3/server/swiggy";
import type { Actor } from "@/features/feature-3/lib/types";

const ADDRESS_ID = "addr_campus_hostel_a";

const actor: Actor = {
  profileId: "profile_1",
  campusId: "campus_1",
  campusName: "Demo Campus",
  displayName: "Student",
  email: "student@example.edu",
  campusLat: 11.25,
  campusLng: 75.78,
};

beforeEach(() => {
  vi.resetAllMocks();
  resetSwiggyAddressCache();
  (getAddresses as ReturnType<typeof vi.fn>).mockResolvedValue([
    { id: ADDRESS_ID, label: "Hostel A", addressLine: "Hostel Block A" },
  ]);
});

describe("feature 3 live Swiggy search arguments", () => {
  it("resolves a saved addressId for Food search instead of coordinates", async () => {
    (searchDishes as ReturnType<typeof vi.fn>).mockResolvedValue([
      {
        id: "item_1",
        name: "Paneer Bowl",
        pricePaise: 18000,
        restaurantId: "rest_1",
        restaurantName: "Campus Kitchen",
        isVeg: true,
      },
    ]);
    const result = await fetchFoodRecommendations({
      actor,
      profile: null,
      today: null,
      query: "paneer",
      budgetPaise: null,
      diet: null,
      proteinGapG: null,
      resultLimit: 3,
    });
    expect(result.cards).toHaveLength(1);
    expect(result.cards[0].cart).toEqual({
      restaurantId: "rest_1",
      menuItemId: "item_1",
    });
    expect(searchDishes).toHaveBeenCalledTimes(1);
    expect(searchDishes).toHaveBeenCalledWith({
      query: "paneer",
      addressId: ADDRESS_ID,
    });
  });

  it("resolves a saved addressId for Instamart search instead of coordinates", async () => {
    (searchProducts as ReturnType<typeof vi.fn>).mockResolvedValue([
      {
        productId: "prod_1",
        name: "Roasted Chana",
        brand: "Campus Foods",
        variants: [
          {
            spinId: "spin_1",
            skuId: "sku_1",
            label: "100 g",
            pricePaise: 4000,
            inStock: true,
          },
        ],
      },
    ]);
    const result = await fetchInstamartRecommendations({
      actor,
      profile: null,
      today: null,
      query: "healthy snacks",
      budgetPaise: null,
      diet: null,
      proteinGapG: null,
      resultLimit: 3,
    });
    expect(result.cards).toHaveLength(1);
    expect(result.cards[0].cart).toEqual({
      spinId: "spin_1",
      skuId: "sku_1",
    });
    expect(searchProducts).toHaveBeenCalledTimes(1);
    expect(searchProducts).toHaveBeenCalledWith({
      query: "healthy snacks",
      addressId: ADDRESS_ID,
    });
  });

  it("fails clearly when the account has no saved Swiggy address", async () => {
    (getAddresses as ReturnType<typeof vi.fn>).mockResolvedValue([]);
    await expect(
      fetchInstamartRecommendations({
        actor,
        profile: null,
        today: null,
        query: "healthy snacks",
        budgetPaise: null,
        diet: null,
        proteinGapG: null,
        resultLimit: 3,
      }),
    ).rejects.toThrow(/No saved Swiggy delivery address/i);
    expect(searchProducts).not.toHaveBeenCalled();
  });
});
