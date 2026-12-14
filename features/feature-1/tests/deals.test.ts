import { describe, expect, it } from "vitest";
import type { Dish } from "@/shared/mcp/tools/types";
import {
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
});
