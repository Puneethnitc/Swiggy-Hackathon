import { describe, expect, it } from "vitest";
import type { FoodCart, InstamartCart } from "@/shared/mcp/tools/types";
import {
  mergeFoodCartItems,
  mergeInstamartCartItems,
} from "@/features/feature-3/server/ordering";
import { Feature3Error } from "@/features/feature-3/server/errors";

function foodCart(overrides: Partial<FoodCart> = {}): FoodCart {
  return {
    restaurantId: "rest_1",
    restaurantName: "Campus Kitchen",
    items: [],
    itemTotalPaise: 0,
    deliveryFeePaise: 0,
    totalPaise: 0,
    ...overrides,
  };
}

function instamartCart(overrides: Partial<InstamartCart> = {}): InstamartCart {
  return {
    items: [],
    itemTotalPaise: 0,
    deliveryFeePaise: 0,
    totalPaise: 0,
    ...overrides,
  };
}

describe("live cart merge safety", () => {
  it("adds a new Food item to an empty cart", () => {
    const items = mergeFoodCartItems(
      foodCart(),
      {
        restaurantId: "rest_1",
        restaurantName: "Campus Kitchen",
        menuItemId: "item_1",
        name: "Paneer Bowl",
      },
      1,
    );
    expect(items).toEqual([{ menuItemId: "item_1", quantity: 1 }]);
  });

  it("increments the matching Food item and preserves other lines", () => {
    const items = mergeFoodCartItems(
      foodCart({
        items: [
          {
            menuItemId: "item_1",
            name: "Paneer Bowl",
            qty: 2,
            unitPricePaise: 18000,
            lineTotalPaise: 36000,
          },
          {
            menuItemId: "item_2",
            name: "Roti",
            qty: 1,
            unitPricePaise: 2000,
            lineTotalPaise: 2000,
          },
        ],
      }),
      {
        restaurantId: "rest_1",
        menuItemId: "item_1",
        name: "Paneer Bowl",
      },
      1,
    );
    expect(items).toEqual([
      { menuItemId: "item_1", quantity: 3 },
      { menuItemId: "item_2", quantity: 1 },
    ]);
  });

  it("refuses to replace a Food cart from another restaurant", () => {
    expect(() =>
      mergeFoodCartItems(
        foodCart({
          restaurantId: "rest_other",
          restaurantName: "Other Kitchen",
          items: [
            {
              menuItemId: "other_1",
              name: "Other Dish",
              qty: 1,
              unitPricePaise: 10000,
              lineTotalPaise: 10000,
            },
          ],
        }),
        {
          restaurantId: "rest_1",
          menuItemId: "item_1",
          name: "Paneer Bowl",
        },
        1,
      ),
    ).toThrow(Feature3Error);
    try {
      mergeFoodCartItems(
        foodCart({
          restaurantId: "rest_other",
          restaurantName: "Other Kitchen",
          items: [
            {
              menuItemId: "other_1",
              name: "Other Dish",
              qty: 1,
              unitPricePaise: 10000,
              lineTotalPaise: 10000,
            },
          ],
        }),
        {
          restaurantId: "rest_1",
          menuItemId: "item_1",
          name: "Paneer Bowl",
        },
        1,
      );
    } catch (error) {
      expect(error).toBeInstanceOf(Feature3Error);
      expect((error as Feature3Error).message).toMatch(/one restaurant/i);
      expect((error as Feature3Error).code).toBe("UNSUPPORTED");
    }
  });

  it("refuses to modify a Food cart whose restaurant is unknown", () => {
    expect(() =>
      mergeFoodCartItems(
        foodCart({
          restaurantId: undefined,
          items: [
            {
              menuItemId: "other_1",
              name: "Other Dish",
              qty: 1,
              unitPricePaise: 10000,
              lineTotalPaise: 10000,
            },
          ],
        }),
        {
          restaurantId: "rest_1",
          menuItemId: "item_1",
          name: "Paneer Bowl",
        },
        1,
      ),
    ).toThrow(/could not verify which restaurant/i);
  });

  it("merges Instamart lines by spinId and skuId", () => {
    const items = mergeInstamartCartItems(
      instamartCart({
        items: [
          {
            spinId: "spin_1",
            skuId: "sku_1",
            name: "Roasted Chana · 100 g",
            qty: 1,
            unitPricePaise: 4000,
            lineTotalPaise: 4000,
          },
          {
            spinId: "spin_1",
            skuId: "sku_2",
            name: "Roasted Chana · 200 g",
            qty: 1,
            unitPricePaise: 7000,
            lineTotalPaise: 7000,
          },
        ],
      }),
      { spinId: "spin_1", skuId: "sku_1", name: "Roasted Chana" },
      1,
    );
    expect(items).toEqual([
      { spinId: "spin_1", skuId: "sku_1", quantity: 2 },
      { spinId: "spin_1", skuId: "sku_2", quantity: 1 },
    ]);
  });

  it("adds a new Instamart item to an empty cart", () => {
    expect(
      mergeInstamartCartItems(
        instamartCart(),
        { spinId: "spin_1", skuId: "sku_1", name: "Roasted Chana" },
        1,
      ),
    ).toEqual([{ spinId: "spin_1", skuId: "sku_1", quantity: 1 }]);
  });

  it("rejects invalid quantities", () => {
    expect(() =>
      mergeInstamartCartItems(
        instamartCart(),
        { spinId: "spin_1", skuId: "sku_1", name: "Roasted Chana" },
        0,
      ),
    ).toThrow(/whole number between 1 and 10/i);
  });
});
