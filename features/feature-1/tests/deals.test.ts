import { describe, expect, it } from "vitest";
import { MOCK_DISHES } from "@/shared/mcp/mock/fixtures";
import { rupeesToPaise } from "@/shared/lib/money";
import type { Dish } from "@/shared/mcp/tools/types";
import {
  buildMenuSearchQueries,
  ensureThreeDeals,
  rankEscapeDeals,
  summarizeDealSource,
} from "@/features/feature-1/lib/deals";

const options = {
  maxPricePaise: 12000,
  maxEtaMinutes: 20,
  messScore: 40,
  worstMealName: "Lunch",
  source: "live" as const,
};

function dish(id: string, pricePaise: number, etaMinutes?: number): Dish {
  return {
    id,
    name: `Dish ${id}`,
    pricePaise,
    restaurantId: `restaurant-${id}`,
    restaurantName: `Restaurant ${id}`,
    restaurantRating: 4.2,
    etaMinutes,
    isBestseller: false,
  };
}

describe("escape deal ranking", () => {
  it("filters price, ETA, and missing ETA before returning three cards", () => {
    const ranked = rankEscapeDeals(
      [
        dish("one", 9900, 15),
        dish("expensive", 12001, 12),
        dish("slow", 8900, 21),
        dish("unknown-eta", 7900),
        dish("two", 10900, 18),
        dish("three", 11900, 20),
      ],
      options,
    );
    expect(ranked.map((deal) => deal.id)).toEqual(["one", "two", "three"]);
    expect(ranked).toHaveLength(3);
    for (const deal of ranked) {
      expect(deal.pricePaise).toBeLessThanOrEqual(12000);
      expect(deal.etaMinutes).toBeLessThanOrEqual(20);
      expect(deal.whyNow.length).toBeGreaterThan(10);
    }
  });

  it("uses only clearly labeled fixtures to fill an empty board", () => {
    const { deals, addedFixtures } = ensureThreeDeals([], options);
    expect(deals).toHaveLength(3);
    expect(addedFixtures).toBe(3);
    expect(deals.every((deal) => deal.source === "fixture")).toBe(true);
    expect(summarizeDealSource(deals)).toBe("fixture");
    expect(deals.every((deal) => deal.pricePaise <= 12000 && deal.etaMinutes <= 20)).toBe(true);
  });

  it("labels a partially fixture-backed board as mixed", () => {
    const live = rankEscapeDeals([dish("only-live", 9900, 15)], options);
    const { deals } = ensureThreeDeals(live, options);
    expect(deals.map((deal) => deal.source)).toEqual(["live", "fixture", "fixture"]);
    expect(summarizeDealSource(deals)).toBe("mixed");
  });

  it("derives contrasting MCP queries from identified mess food items", () => {
    const northQueries = buildMenuSearchQueries(
      ["Rice", "Dal", "Chapati", "Potato curry"],
      "Lunch",
    );
    expect(northQueries).toContain("biryani");
    expect(northQueries).toContain("paneer");
    expect(northQueries.join(" ")).not.toContain("budget meals");

    const southQueries = buildMenuSearchQueries(
      ["Idli", "Vada", "Sambar"],
      "Breakfast",
    );
    expect(southQueries).toContain("roll");
    expect(southQueries).not.toContain("dosa");
  });

  it("penalizes mess-overlapping dishes and explains why each deal fits the menu", () => {
    const candidates: Dish[] = [
      {
        id: "aloo_paratha",
        name: "Aloo Paratha Combo",
        pricePaise: 7900,
        restaurantId: "r1",
        restaurantName: "Campus Kitchen",
        restaurantRating: 4.3,
        etaMinutes: 14,
        isBestseller: false,
      },
      {
        id: "paneer_meal",
        name: "Paneer Butter Masala + 2 Roti",
        pricePaise: 11500,
        restaurantId: "r1",
        restaurantName: "Campus Kitchen",
        restaurantRating: 4.3,
        etaMinutes: 14,
        isBestseller: false,
      },
      {
        id: "biryani",
        name: "Chicken Biryani",
        pricePaise: 11900,
        restaurantId: "r2",
        restaurantName: "Biryani Junction",
        restaurantRating: 4.4,
        etaMinutes: 18,
        isBestseller: true,
      },
    ];

    const ranked = rankEscapeDeals(candidates, {
      ...options,
      messItems: ["Rice", "Dal", "Chapati", "Potato curry"],
    });
    expect(ranked[0]?.id).not.toBe("aloo_paratha");
    expect(ranked[ranked.length - 1]?.id).toBe("aloo_paratha");
    expect(ranked[0]?.whyNow).toMatch(/Potato curry|Rice|Dal|Chapati/i);
  });

  it("produces different top-3 Escape Deals for genuinely different mess menu profiles", () => {
    const pool: Dish[] = MOCK_DISHES.map((item) => ({
      id: item.menu_item_id,
      name: item.name,
      pricePaise: rupeesToPaise(item.price),
      restaurantId: item.restaurant_id,
      restaurantName: item.restaurant_name,
      restaurantRating: item.restaurant_rating,
      etaMinutes: item.deliveryTimeMinutes,
      isVeg: item.isVeg,
      description: item.description,
      category: item.category,
      isBestseller: item.isBestseller,
    }));

    const potatoDalTop3 = rankEscapeDeals(pool, {
      ...options,
      messItems: ["Dal tadka", "Potato fry", "Rice", "Tawa roti"],
    })
      .slice(0, 3)
      .map((deal) => deal.id);

    const legumeHeavyTop3 = rankEscapeDeals(pool, {
      ...options,
      messItems: ["Chana masala", "Dal", "Plain rice", "Roti"],
    })
      .slice(0, 3)
      .map((deal) => deal.id);

    const chineseTop3 = rankEscapeDeals(pool, {
      ...options,
      messItems: ["Veg hakka noodles", "Cabbage manchurian", "Fried rice"],
    })
      .slice(0, 3)
      .map((deal) => deal.id);

    const southIndianTop3 = rankEscapeDeals(pool, {
      ...options,
      messItems: ["Idli", "Vada", "Sambar", "Curd rice"],
    })
      .slice(0, 3)
      .map((deal) => deal.id);

    // Distinct profiles select distinct top-3 dishes without duplicating mess dishes.
    expect(potatoDalTop3).not.toEqual(legumeHeavyTop3);
    expect(legumeHeavyTop3).not.toEqual(chineseTop3);
    expect(chineseTop3).not.toEqual(southIndianTop3);
    expect(chineseTop3).not.toContain("item_veg_fried_rice");
    expect(chineseTop3).not.toContain("item_chilli_garlic_noodles");
    expect(chineseTop3).not.toContain("item_veg_momos");
    expect(southIndianTop3).not.toContain("item_masala_dosa");
    expect(potatoDalTop3).not.toContain("item_aloo_paratha_combo");
  });
});
