import type {
  DineoutRestaurant,
  Dish,
  InstamartProduct,
  InstamartVariant,
} from "@/shared/mcp/tools/types";
import { fitsBudget } from "@/features/feature-3/lib/budget";
import type {
  Diet,
  NutritionEstimate,
  NutritionValues,
} from "@/features/feature-3/lib/types";

export interface RankContext {
  remainingBudgetPaise: number | null;
  effectiveBudgetPaise: number | null;
  proteinGapG: number | null;
  remainingCalories: number | null;
  diet: Diet | null;
  loggedFoodNames: string[];
  resultLimit: number;
}

export interface RankedFood {
  dish: Dish;
  nutrition: NutritionEstimate;
  score: number;
  reasons: string[];
}

export interface RankedInstamart {
  product: InstamartProduct;
  variant: InstamartVariant;
  nutrition: NutritionEstimate;
  score: number;
  reasons: string[];
}

export interface RankedDineout {
  restaurant: DineoutRestaurant;
  score: number;
  reasons: string[];
}

function clamp(value: number, min = 0, max = 1): number {
  return Math.min(max, Math.max(min, value));
}

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2);
}

function overlapWithLogged(name: string, logged: string[]): number {
  const candidateTokens = new Set(tokens(name));
  let matches = 0;
  for (const loggedName of logged) {
    for (const token of tokens(loggedName)) {
      if (candidateTokens.has(token)) matches += 1;
    }
  }
  return matches;
}

const DIET_RESTRICTIVENESS: Record<Diet, number> = {
  non_vegetarian: 0,
  eggetarian: 1,
  vegetarian: 2,
  vegan: 3,
};

const MEAT_TOKENS = new Set([
  "anchovy",
  "bacon",
  "beef",
  "chicken",
  "crab",
  "duck",
  "fish",
  "ham",
  "keema",
  "kheema",
  "lamb",
  "meat",
  "mutton",
  "octopus",
  "pepperoni",
  "pork",
  "prawn",
  "prawns",
  "salami",
  "sausage",
  "seafood",
  "shrimp",
  "squid",
  "turkey",
]);

const EGG_TOKENS = new Set([
  "egg",
  "eggs",
  "mayo",
  "mayonnaise",
  "omelet",
  "omelette",
]);

const DAIRY_TOKENS = new Set([
  "butter",
  "buttermilk",
  "cheese",
  "cream",
  "curd",
  "dahi",
  "dairy",
  "ghee",
  "icecream",
  "kheer",
  "khoya",
  "lassi",
  "malai",
  "mawa",
  "milk",
  "milkshake",
  "paneer",
  "raita",
  "yogurt",
  "yoghurt",
]);

const HONEY_TOKENS = new Set(["honey"]);

/**
 * Saved profile diet is a hard constraint. A request can only make it more
 * restrictive: non_vegetarian -> eggetarian -> vegetarian -> vegan.
 */
export function resolveEffectiveDiet(
  profileDiet: Diet | null,
  requestedDiet: Diet | null,
): Diet | null {
  if (!profileDiet) return requestedDiet;
  if (!requestedDiet) return profileDiet;
  return DIET_RESTRICTIVENESS[requestedDiet] >
    DIET_RESTRICTIVENESS[profileDiet]
    ? requestedDiet
    : profileDiet;
}

export function foodVegFilter(diet: Diet | null): 0 | 1 | undefined {
  return diet && diet !== "non_vegetarian" ? 1 : undefined;
}

function hasAnyToken(nameTokens: Set<string>, excluded: Set<string>): boolean {
  for (const token of excluded) {
    if (nameTokens.has(token)) return true;
  }
  return false;
}

/**
 * Live Swiggy data does not reliably distinguish egg from meat, and vegan
 * compatibility is not returned at all. The live flag is authoritative when
 * present; otherwise obvious name tokens are excluded conservatively.
 */
export function isDietCompatible(
  diet: Diet | null,
  isVeg: boolean | undefined,
  name = "",
): boolean {
  if (!diet || diet === "non_vegetarian") return true;
  if (isVeg === false) return false;

  const nameTokens = new Set(tokens(name));
  if (hasAnyToken(nameTokens, MEAT_TOKENS)) return false;
  if (diet === "vegetarian" && hasAnyToken(nameTokens, EGG_TOKENS)) {
    return false;
  }
  if (diet === "vegan") {
    if (
      hasAnyToken(nameTokens, EGG_TOKENS) ||
      hasAnyToken(nameTokens, DAIRY_TOKENS) ||
      hasAnyToken(nameTokens, HONEY_TOKENS)
    ) {
      return false;
    }
  }
  return true;
}

function nutritionScoreReasons(
  nutrition: NutritionEstimate,
  context: RankContext,
): { score: number; reasons: string[]; penalty: number } {
  const reasons: string[] = [];
  let score = 0;
  let penalty = 0;
  const values: Partial<NutritionValues> | null =
    nutrition.source === "unavailable"
      ? null
      : {
          calories: nutrition.calories ?? 0,
          proteinG: nutrition.proteinG ?? 0,
          carbsG: nutrition.carbsG ?? 0,
          fatG: nutrition.fatG ?? 0,
        };

  if (!values) {
    penalty += 6;
    return { score, reasons, penalty };
  }

  if (context.proteinGapG !== null && context.proteinGapG > 0) {
    const protein = values.proteinG ?? 0;
    score += clamp(protein / context.proteinGapG) * 30;
    if (protein >= 5) {
      reasons.push(`Estimated ${Math.round(protein * 10) / 10} g protein`);
    }
  } else {
    score += Math.min(10, (values.proteinG ?? 0) / 2);
  }

  if (context.remainingCalories !== null && context.remainingCalories > 0) {
    const calories = values.calories ?? 0;
    const expected = Math.min(Math.max(context.remainingCalories * 0.35, 250), 650);
    const fit = clamp(1 - Math.abs(calories - expected) / Math.max(expected, 1));
    score += fit * 12;
    if (calories > context.remainingCalories + 250) {
      penalty += 8;
    }
  }
  return { score, reasons, penalty };
}

export function rankFoodCandidates(
  candidates: Array<{ dish: Dish; nutrition: NutritionEstimate }>,
  context: RankContext,
): RankedFood[] {
  const foodNames = context.loggedFoodNames.map((name) => name.toLowerCase());
  const filtered = candidates.filter(({ dish }) => {
    if (!dish.id || !dish.name.trim()) return false;
    if (!isDietCompatible(context.diet, dish.isVeg, dish.name)) return false;
    if (!fitsBudget(dish.pricePaise, context.effectiveBudgetPaise)) {
      return false;
    }
    return true;
  });

  const scored = filtered.map(({ dish, nutrition }) => {
    const reasons: string[] = [];
    let score = 0;

    if (context.effectiveBudgetPaise !== null && context.effectiveBudgetPaise > 0) {
      if (dish.pricePaise > 0) {
        const ratio = dish.pricePaise / context.effectiveBudgetPaise;
        score += clamp(1 - ratio) * 25;
        if (ratio <= 0.75) {
          reasons.push("Fits the remaining food budget");
        } else {
          reasons.push("Within budget but uses most of it");
        }
      } else {
        reasons.push("Price not returned — verify before ordering");
      }
    }

    const nutritionPart = nutritionScoreReasons(nutrition, context);
    score += nutritionPart.score;
    reasons.push(...nutritionPart.reasons);
    score -= nutritionPart.penalty;

    if (typeof dish.restaurantRating === "number" && dish.restaurantRating > 0) {
      score += clamp(dish.restaurantRating / 5) * 10;
      reasons.push(`Rated ${dish.restaurantRating}`);
    }
    if (typeof dish.etaMinutes === "number" && dish.etaMinutes > 0) {
      score += clamp(1 - dish.etaMinutes / 60) * 8;
      reasons.push(`ETA about ${dish.etaMinutes} min`);
    }
    if (dish.isVeg === true) {
      score += 2;
    }

    const overlap = overlapWithLogged(dish.name, foodNames);
    if (overlap > 0) {
      score -= Math.min(8, overlap * 3);
      reasons.push("Similar to something already logged today");
    }

    return {
      dish,
      nutrition,
      score: Math.round(score * 1000) / 1000,
      reasons: reasons.slice(0, 4),
    };
  });

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.dish.name.localeCompare(b.dish.name) ||
      a.dish.id.localeCompare(b.dish.id),
  );
  return scored.slice(0, Math.min(3, Math.max(1, context.resultLimit)));
}

export function rankInstamartCandidates(
  candidates: Array<{
    product: InstamartProduct;
    variant: InstamartVariant;
    nutrition: NutritionEstimate;
  }>,
  context: RankContext,
): RankedInstamart[] {
  const foodNames = context.loggedFoodNames.map((name) => name.toLowerCase());
  const filtered = candidates.filter(({ product, variant }) => {
    if (!product.productId || !product.name.trim()) return false;
    if (!isDietCompatible(context.diet, undefined, product.name)) return false;
    if (!variant.spinId || !variant.skuId) return false;
    if (!variant.inStock) return false;
    if (variant.pricePaise <= 0) return false;
    if (!fitsBudget(variant.pricePaise, context.effectiveBudgetPaise)) {
      return false;
    }
    return true;
  });

  const scored = filtered.map(({ product, variant, nutrition }) => {
    const reasons: string[] = ["In stock in the live Instamart result"];
    let score = 0;

    if (context.effectiveBudgetPaise !== null && context.effectiveBudgetPaise > 0) {
      const ratio = variant.pricePaise / context.effectiveBudgetPaise;
      score += clamp(1 - ratio) * 25;
      if (ratio <= 0.75) {
        reasons.push("Fits the remaining snack budget");
      } else {
        reasons.push("Within budget but uses most of it");
      }
    }

    const nutritionPart = nutritionScoreReasons(nutrition, context);
    score += nutritionPart.score;
    reasons.push(...nutritionPart.reasons);
    score -= nutritionPart.penalty;

    const overlap = overlapWithLogged(product.name, foodNames);
    if (overlap > 0) {
      score -= Math.min(8, overlap * 3);
      reasons.push("Similar to something already logged today");
    }

    return {
      product,
      variant,
      nutrition,
      score: Math.round(score * 1000) / 1000,
      reasons: reasons.slice(0, 4),
    };
  });

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.product.name.localeCompare(b.product.name) ||
      a.variant.spinId.localeCompare(b.variant.spinId),
  );

  const seen = new Set<string>();
  const unique: RankedInstamart[] = [];
  for (const item of scored) {
    if (seen.has(item.product.productId)) continue;
    seen.add(item.product.productId);
    unique.push(item);
    if (unique.length >= Math.min(3, Math.max(1, context.resultLimit))) break;
  }
  return unique;
}

export function rankDineoutCandidates(
  restaurants: DineoutRestaurant[],
  context: {
    query: string;
    proteinGapG: number | null;
    resultLimit: number;
  },
): RankedDineout[] {
  const queryTokens = tokens(context.query);
  const filtered = restaurants.filter(
    (restaurant) => restaurant.id && restaurant.name.trim(),
  );
  const scored = filtered.map((restaurant) => {
    const reasons: string[] = [];
    let score = 0;
    if (typeof restaurant.avgRating === "number" && restaurant.avgRating > 0) {
      score += clamp(restaurant.avgRating / 5) * 30;
      reasons.push(`Rated ${restaurant.avgRating}`);
    }
    if (typeof restaurant.distanceKm === "number" && restaurant.distanceKm >= 0) {
      score += clamp(1 - restaurant.distanceKm / 15) * 15;
      reasons.push(`${restaurant.distanceKm} km away`);
    }
    if (restaurant.cuisines.length > 0) {
      reasons.push(`Cuisines: ${restaurant.cuisines.slice(0, 3).join(", ")}`);
    }
    if (queryTokens.length > 0 && restaurant.cuisines.length > 0) {
      const cuisines = restaurant.cuisines.join(" ").toLowerCase();
      const matches = queryTokens.filter((token) => cuisines.includes(token)).length;
      score += matches * 10;
    }
    if (context.proteinGapG !== null && context.proteinGapG > 0) {
      // Dineout search returns no menu or nutrition data; do not fabricate it.
      reasons.push("Dish-level protein ranking unavailable from live Dineout data");
    }
    return {
      restaurant,
      score: Math.round(score * 1000) / 1000,
      reasons: reasons.slice(0, 4),
    };
  });

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.restaurant.name.localeCompare(b.restaurant.name) ||
      a.restaurant.id.localeCompare(b.restaurant.id),
  );
  return scored.slice(0, Math.min(3, Math.max(1, context.resultLimit)));
}
