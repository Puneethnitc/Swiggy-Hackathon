import { beforeEach, describe, expect, it } from "vitest";
import { resetMockState } from "@/shared/mcp/mock";
import { getRestaurantMenu, searchDishes, searchRestaurants, updateFoodCart, placeFoodOrder } from "@/shared/mcp/tools/food";
import { searchProducts, updateInstamartCart } from "@/shared/mcp/tools/instamart";

beforeEach(() => {
  process.env.SWIGGY_MCP_MODE = "mock";
  resetMockState();
});

describe("mock Swiggy MCP wrappers", () => {
  it("search_menu returns at least 10 paise-priced dishes", async () => {
    const dishes = await searchDishes({ query: "menu" });
    expect(dishes.length).toBeGreaterThanOrEqual(10);
    expect(dishes.every((dish) => Number.isInteger(dish.pricePaise))).toBe(true);
    expect(dishes.some((dish) => dish.pricePaise <= 12000)).toBe(true);
  });

  it("search_restaurants includes ETA and restaurant-bound dishes", async () => {
    const result = await searchRestaurants({ query: "biryani" });
    expect(result.restaurants.length).toBeGreaterThan(0);
    expect(result.dishes.length).toBeGreaterThan(0);
    expect(result.dishes.every((dish) => dish.etaMinutes !== undefined)).toBe(
      true,
    );
  });

  it("get_restaurant_menu returns sections bound to the restaurant", async () => {
    const menu = await getRestaurantMenu({ restaurantId: "rest_campus_kitchen" });
    const items = menu.sections.flatMap((section) => section.items);
    expect(items.length).toBeGreaterThanOrEqual(5);
    expect(menu.restaurant.id).toBe("rest_campus_kitchen");
    expect(
      items.every((dish) => dish.restaurantId === "rest_campus_kitchen"),
    ).toBe(true);
  });

  it("builds a single-store food cart and places a mock order", async () => {
    const cart = await updateFoodCart({
      restaurantId: "rest_wok_roll",
      restaurantName: "Wok & Roll",
      addressId: "addr_campus_hostel_a",
      items: [
        { menuItemId: "item_veg_fried_rice", quantity: 2 },
        { menuItemId: "item_soya_chaap_wrap", quantity: 1 },
      ],
    });
    expect(cart.items).toHaveLength(2);
    expect(cart.itemTotalPaise).toBe(9900 * 2 + 10900);
    expect(cart.deliveryFeePaise).toBe(2500);
    expect(cart.totalPaise).toBe(9900 * 2 + 10900 + 2500);

    const placed = await placeFoodOrder({
      addressId: "addr_campus_hostel_a",
    });
    expect(placed.orderId).toMatch(/^mock_food_order_/);
    expect(placed.status).toBe("CONFIRMED");
  });

  it("returns an Instamart catalogue and cart", async () => {
    const products = await searchProducts({ query: "noodles" });
    expect(products.length).toBeGreaterThan(0);
    const variant = products[0].variants[0];
    const cart = await updateInstamartCart({
      items: [
        {
          spinId: variant.spinId,
          skuId: variant.skuId,
          quantity: 2,
        },
      ],
    });
    expect(cart.items[0].qty).toBe(2);
    expect(cart.totalPaise).toBeGreaterThan(0);
  });
});
