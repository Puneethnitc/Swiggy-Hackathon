import { describe, expect, it } from "vitest";
import { buildGroupOrderUrl } from "@/features/feature-1/lib/handoff";

describe("Group Orders handoff", () => {
  it("builds the frozen URL with encoded values and integer paise", () => {
    const url = buildGroupOrderUrl({
      restaurantId: "rest / 1",
      restaurantName: "Café + Co",
      id: "item & 2",
      name: "Paneer / rice bowl",
      pricePaise: 12000,
    });
    const parsed = new URL(url, "https://campus.test");
    expect(parsed.pathname).toBe("/group-orders/new");
    expect(Object.fromEntries(parsed.searchParams)).toEqual({
      storeId: "rest / 1",
      storeName: "Café + Co",
      itemId: "item & 2",
      itemName: "Paneer / rice bowl",
      price: "12000",
    });
    expect(url).toContain("storeName=Caf%C3%A9+%2B+Co");
    expect(url).toContain("price=12000");
  });

  it("rejects fractional prices and incomplete deal data", () => {
    const deal = {
      restaurantId: "rest",
      restaurantName: "Restaurant",
      id: "item",
      name: "Dish",
      pricePaise: 99.5,
    };
    expect(() => buildGroupOrderUrl(deal)).toThrow(/integer number of paise/);
    expect(() => buildGroupOrderUrl({ ...deal, pricePaise: 9900, id: "" })).toThrow(/required/);
  });
});
