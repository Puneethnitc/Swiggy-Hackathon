import type { Dish } from "@/shared/mcp/tools/types";
import { DEMO_DISHES } from "@/features/feature-1/lib/fixtures";
import type { EscapeDeal, ScanResult } from "@/features/feature-1/lib/schema";

export interface DealRankingOptions {
  maxPricePaise: number;
  maxEtaMinutes: number;
  messScore: number;
  worstMealName: string;
  messItems?: string[];
  source: EscapeDeal["source"];
}

interface MessSignals {
  hasRice: boolean;
  hasDal: boolean;
  hasRoti: boolean;
  hasPotato: boolean;
  hasSoya: boolean;
  hasCabbage: boolean;
  hasChinese: boolean;
  hasSouthIndian: boolean;
  hasNonVeg: boolean;
  hasPaneer: boolean;
  distinctiveTokens: string[];
  highlightItems: string[];
}

const GENERIC_TOKENS = new Set([
  "curry",
  "sabzi",
  "fry",
  "tadka",
  "steamed",
  "plain",
  "tawa",
  "mixed",
  "veg",
  "bowl",
  "combo",
  "masala",
  "special",
  "with",
  "and",
  "rice",
  "dal",
  "roti",
  "chapati",
  "phulka",
  "curd",
]);

function analyzeMessItems(items: string[]): MessSignals {
  const joined = items.join(" ");
  const hasRice = /\b(rice|pulao|khichdi|biryani)\b/i.test(joined);
  const hasDal = /\b(dal|sambar|rasam|rajma|chana|chole)\b/i.test(joined);
  const hasRoti = /\b(roti|chapati|phulka|paratha|naan|poori|puri)\b/i.test(joined);
  const hasPotato = /\b(potato|aloo|batata)\b/i.test(joined);
  const hasSoya = /\b(soya|soy|nutrela)\b/i.test(joined);
  const hasCabbage = /\b(cabbage|patta gobi)\b/i.test(joined);
  const hasChinese = /\b(noodles|hakka|manchurian|fried rice|momos)\b/i.test(joined);
  const hasSouthIndian = /\b(idli|dosa|vada|upma|uttapam|pongal|sambar|rasam|poriyal)\b/i.test(joined);
  const hasNonVeg = /\b(chicken|egg|anda|mutton|fish)\b/i.test(joined);
  const hasPaneer = /\bpaneer\b/i.test(joined);

  const distinctiveTokens = Array.from(
    new Set(
      joined
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((token) => token.length >= 3 && !GENERIC_TOKENS.has(token)),
    ),
  );

  const highlightItems = items
    .map((item) => item.trim())
    .filter(Boolean)
    .sort((left, right) => {
      const leftStaple = /^(steamed\s+)?(rice|tawa\s+roti|roti|chapati|phulka|curd|salad|pickle|papad|tea)$/i.test(left);
      const rightStaple = /^(steamed\s+)?(rice|tawa\s+roti|roti|chapati|phulka|curd|salad|pickle|papad|tea)$/i.test(right);
      return Number(leftStaple) - Number(rightStaple);
    })
    .slice(0, 2);

  return {
    hasRice,
    hasDal,
    hasRoti,
    hasPotato,
    hasSoya,
    hasCabbage,
    hasChinese,
    hasSouthIndian,
    hasNonVeg,
    hasPaneer,
    distinctiveTokens,
    highlightItems,
  };
}

/**
 * Derive food-search queries from the uploaded mess meal's items so Swiggy
 * discovery looks for contrasting or protein-upgrading meals rather than
 * repeating what the mess already serves.
 */
export function buildMenuSearchQueries(
  messItems: string[],
  worstMealName: string,
): string[] {
  const signals = analyzeMessItems(messItems);
  const queries: string[] = [];
  const meal = worstMealName.toLowerCase();

  if (!signals.hasNonVeg) {
    queries.push("biryani");
  }
  if (!signals.hasPaneer) {
    queries.push("paneer");
  }
  if (signals.hasSouthIndian) {
    queries.push("roll");
    queries.push("noodles");
  } else if (signals.hasChinese) {
    queries.push("dosa");
    queries.push("roll");
  } else if (meal.includes("breakfast")) {
    queries.push("dosa");
    queries.push("poha");
  } else if (signals.hasRice || signals.hasDal || signals.hasPotato || signals.hasRoti) {
    queries.push("dosa");
    queries.push("momos");
  } else {
    queries.push("rice bowl");
  }

  return Array.from(new Set(queries)).slice(0, 3);
}

function compareDishToMess(dish: Dish, signals: MessSignals | null): {
  delta: number;
  upgraded: boolean;
  contrasted: boolean;
} {
  if (!signals) return { delta: 0, upgraded: false, contrasted: false };

  const nameLower = dish.name.toLowerCase();
  const text = `${dish.name} ${dish.category ?? ""} ${dish.description ?? ""}`.toLowerCase();
  let delta = 0;

  if (signals.hasSoya && /\b(soya|soy)\b/.test(text)) delta -= 28;
  if (signals.hasPotato && /\b(potato|aloo|batata)\b/.test(nameLower)) delta -= 25;
  if (signals.hasCabbage && /\bcabbage\b/.test(text)) delta -= 22;
  if (signals.hasChinese && /\b(fried rice|noodles|manchurian|momos)\b/.test(text)) delta -= 26;
  if (signals.hasSouthIndian && /\b(idli|dosa|vada|upma|sambar|rasam|curd rice)\b/.test(text)) delta -= 24;
  if (signals.hasDal && /\b(dal|rajma|chole)\b/.test(nameLower)) delta -= 20;

  let tokenMatches = 0;
  for (const token of signals.distinctiveTokens) {
    if (new RegExp(`\\b${token}\\b`).test(nameLower)) tokenMatches += 1;
  }
  delta -= Math.min(18, tokenMatches * 6);

  const hasHeavyLegume = /\b(rajma|chana|chole)\b/.test(signals.distinctiveTokens.join(" "));
  const isProteinUpgrade =
    !signals.hasNonVeg &&
    !signals.hasPaneer &&
    /\b(chicken|egg|paneer|biryani)\b/.test(text);
  const isFormatContrast =
    (signals.hasRice || signals.hasDal || signals.hasRoti || signals.hasSouthIndian || signals.hasChinese) &&
    /\b(dosa|roll|wrap|pav bhaji|momos|noodles|fried rice|biryani|paratha)\b/.test(text);

  if (delta >= -6) {
    if (signals.hasSouthIndian) {
      if (/\b(roll|paneer|biryani|noodles|fried rice|momos)\b/.test(text)) delta += 16;
    } else if (signals.hasChinese) {
      if (/\b(paneer|biryani|dosa|paratha|rajma|pav bhaji|egg)\b/.test(text)) delta += 16;
    } else if (hasHeavyLegume) {
      if (/\b(pav bhaji|momos|dosa|noodles)\b/.test(text)) delta += 16;
      else if (isProteinUpgrade) delta += 6;
    } else if (signals.hasPotato || signals.hasSoya || signals.hasCabbage) {
      if (/\b(paneer|egg)\b/.test(text)) delta += 16;
      else if (/\b(chicken|biryani)\b/.test(text)) delta += 12;
      else if (isFormatContrast) delta += 8;
    } else {
      if (isProteinUpgrade) delta += 14;
      else if (isFormatContrast) delta += 10;
    }
  }

  return {
    delta,
    upgraded: isProteinUpgrade,
    contrasted: isFormatContrast,
  };
}

function whyNow(
  dish: Dish,
  options: DealRankingOptions,
  signals: MessSignals | null,
  comparison: { upgraded: boolean; contrasted: boolean },
): string {
  const meal = options.worstMealName.toLowerCase();
  const eta = Math.round(dish.etaMinutes ?? 0);

  if (signals && signals.highlightItems.length > 0) {
    const messFocus = signals.highlightItems.join(" & ");
    if (comparison.upgraded) {
      return `Upgrades today's ${messFocus} with ${dish.name} in ${eta} min.`;
    }
    if (comparison.contrasted) {
      return `Skips today's ${messFocus} for ${dish.name} (${eta} min).`;
    }
    return `A fresh switch from ${messFocus} on today's ${meal} menu.`;
  }

  if (options.messScore < 55) {
    return `A change from today's ${meal}, without stretching your budget.`;
  }
  if ((dish.etaMinutes ?? 99) <= 15) {
    return `A quick ${eta}-minute switch from today's ${meal}.`;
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
  const signals =
    options.messItems && options.messItems.length > 0
      ? analyzeMessItems(options.messItems)
      : null;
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
      const comparison = compareDishToMess(dish, signals);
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
          whyNow: whyNow(dish, options, signals, comparison),
          source: options.source,
        },
        rank: priceScore + ratingScore + etaScore + escapeScore + comparison.delta,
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
  fallbackSource: EscapeDeal["source"] = "fixture",
): ScanResult["dealSource"] {
  if (deals.length === 0) return fallbackSource;
  return deals.every((deal) => deal.source === deals[0]?.source)
    ? (deals[0]?.source ?? fallbackSource)
    : "mixed";
}
