import type { Dish } from "@/shared/mcp/tools/types";
import { DEMO_DISHES } from "@/features/feature-1/lib/fixtures";
import type { EscapeDeal, ScanResult } from "@/features/feature-1/lib/schema";

export interface DealRankingOptions {
  maxPricePaise: number;
  maxEtaMinutes: number;
  messScore: number;
  worstMealName: string;
  source: EscapeDeal["source"];
}

function whyNow(dish: Dish, options: DealRankingOptions): string {
  const meal = options.worstMealName.toLowerCase();
  if (options.messScore < 55) {
    return `A change from today's ${meal}, without stretching your budget.`;
  }
  if ((dish.etaMinutes ?? 99) <= 15) {
    return `A quick ${dish.etaMinutes}-minute switch from today's ${meal}.`;
  }
  if (dish.isBestseller) {
    return `A popular alternative for ${meal}, right on budget.`;
  }
  return `A different plate for ${meal}, with less wait and more variety.`;
}

export function rankEscapeDeals(
  dishes: Dish[],
  options: DealRankingOptions,
): EscapeDeal[] {
  const seen = new Set<string>();
  return dishes
    .filter((dish) => {
      const key = `${dish.restaurantId}:${dish.id}`;
      const eligible =
        dish.id.trim() &&
        dish.name.trim() &&
        dish.restaurantId.trim() &&
        dish.restaurantName.trim() &&
        Number.isSafeInteger(dish.pricePaise) &&
        dish.pricePaise >= 0 &&
        dish.pricePaise <= options.maxPricePaise &&
        dish.etaMinutes !== undefined &&
        dish.etaMinutes > 0 &&
        dish.etaMinutes <= options.maxEtaMinutes &&
        !seen.has(key);
      if (eligible) seen.add(key);
      return Boolean(eligible);
    })
    .map((dish) => {
      const rating =
        dish.restaurantRating !== undefined &&
        Number.isFinite(dish.restaurantRating)
          ? Math.max(0, Math.min(5, dish.restaurantRating))
          : null;
      const priceScore = 35 * (1 - dish.pricePaise / options.maxPricePaise);
      const ratingScore = 30 * ((rating ?? 3.5) / 5);
      const etaScore = 20 * (1 - (dish.etaMinutes ?? 0) / options.maxEtaMinutes);
      const escapeScore = 15 * ((100 - options.messScore) / 100);
      return {
        deal: {
          id: dish.id,
          name: dish.name,
          restaurantId: dish.restaurantId,
          restaurantName: dish.restaurantName,
          pricePaise: dish.pricePaise,
          etaMinutes: dish.etaMinutes ?? 0,
          rating,
          ...(dish.isVeg !== undefined ? { isVeg: dish.isVeg } : {}),
          isBestseller: dish.isBestseller ?? false,
          whyNow: whyNow(dish, options),
          source: options.source,
        },
        rank: priceScore + ratingScore + etaScore + escapeScore,
      };
    })
    .sort(
      (left, right) =>
        right.rank - left.rank ||
        left.deal.pricePaise - right.deal.pricePaise ||
        left.deal.etaMinutes - right.deal.etaMinutes,
    )
    .map(({ deal }) => deal);
}

export function ensureThreeDeals(
  ranked: EscapeDeal[],
  options: DealRankingOptions,
): { deals: [EscapeDeal, EscapeDeal, EscapeDeal]; addedFixtures: number } {
  const selected = ranked.slice(0, 3);
  const selectedIds = new Set(selected.map((deal) => deal.id));
  const fixtures = rankEscapeDeals(
    DEMO_DISHES.filter((dish) => !selectedIds.has(dish.id)),
    { ...options, source: "fixture" },
  );
  const deals = [...selected, ...fixtures].slice(0, 3) as [
    EscapeDeal,
    EscapeDeal,
    EscapeDeal,
  ];
  return { deals, addedFixtures: deals.filter((deal) => deal.source === "fixture").length };
}

export function summarizeDealSource(
  deals: EscapeDeal[],
): ScanResult["dealSource"] {
  return deals.every((deal) => deal.source === deals[0]?.source)
    ? (deals[0]?.source ?? "fixture")
    : "mixed";
}
