import { McpError } from "@/shared/mcp/errors";
import { searchDineoutRestaurants } from "@/shared/mcp/tools/dineout";
import { searchDishes } from "@/shared/mcp/tools/food";
import { searchProducts } from "@/shared/mcp/tools/instamart";
import type { InstamartProduct, InstamartVariant } from "@/shared/mcp/tools/types";
import { nextMealSlot } from "@/features/feature-3/lib/dates";
import { allergenWarningFor } from "@/features/feature-3/lib/guardrails";
import {
  estimationQualityFor,
  evaluateReferenceByName,
} from "@/features/feature-3/lib/nutrition";
import type { SaveMealInput } from "@/features/feature-3/lib/schemas";
import {
  foodVegFilter,
  rankDineoutCandidates,
  rankFoodCandidates,
  rankInstamartCandidates,
  resolveEffectiveDiet,
  type RankContext,
} from "@/features/feature-3/lib/rank";
import type {
  Actor,
  Diet,
  Feature3Profile,
  MealSlot,
  NutritionEstimate,
  RecommendationCard,
  TodaySummary,
  Vertical,
} from "@/features/feature-3/lib/types";
import {
  asNumber,
  asRecord,
  asString,
  getFeature3Db,
} from "@/features/feature-3/server/db";
import { saveMealLog } from "@/features/feature-3/server/diary";
import { Feature3Error } from "@/features/feature-3/server/errors";
import { resolveSwiggyAddressId } from "@/features/feature-3/server/swiggy";

export interface ServiceSearchResult {
  vertical: Vertical;
  cards: RecommendationCard[];
  liveCount: number;
  fetchedAt: string;
  notice?: string;
}

function estimateFromLiveName(
  name: string,
  quantityText = "",
): NutritionEstimate {
  const reference = evaluateReferenceByName(name, 1, "serving", quantityText);
  if (reference) {
    return {
      ...reference.values,
      source: "reference_estimate",
      note: `Estimated from a sourced composition reference (${reference.compositionKey}, ${reference.grams} g). Actual recipe or product may differ.`,
    };
  }
  return {
    source: "unavailable",
    note: "No composition reference matched this live item; nutrition estimate unavailable.",
  };
}

function foodContext(
  profile: Feature3Profile | null,
  today: TodaySummary | null,
  plan: {
    budgetPaise: number | null;
    diet: Diet | null;
    proteinGapG: number | null;
    resultLimit: number;
  },
): RankContext {
  const remainingFromProfile =
    today && today.dailyBudgetPaise > 0 ? today.remainingBudgetPaise : null;
  const budgets = [plan.budgetPaise, remainingFromProfile].filter(
    (value): value is number => value !== null,
  );
  const effectiveBudgetPaise =
    budgets.length > 0 ? Math.min(...budgets) : null;
  const proteinGapG =
    plan.proteinGapG ??
    (today
      ? Math.max(0, today.targets.proteinG - today.totals.proteinG)
      : null);
  const remainingCalories =
    today && today.targets.calories > 0
      ? Math.max(0, today.targets.calories - today.totals.calories)
      : null;
  return {
    remainingBudgetPaise: remainingFromProfile,
    effectiveBudgetPaise,
    proteinGapG,
    remainingCalories,
    diet: resolveEffectiveDiet(profile?.diet ?? null, plan.diet),
    loggedFoodNames:
      today?.meals.flatMap((meal) => meal.items.map((item) => item.name)) ?? [],
    resultLimit: plan.resultLimit,
  };
}

function dietVerificationNotice(diet: Diet | null): string | null {
  if (diet === "eggetarian") {
    return "Live Food data does not reliably distinguish egg dishes from other non-veg items. Obvious non-veg items were excluded; confirm ingredients with the restaurant.";
  }
  if (diet === "vegan") {
    return "Live Food data cannot fully verify vegan compatibility. Obvious meat, fish, egg, dairy, and honey items were excluded by name and the live veg flag, but confirm ingredients with the restaurant.";
  }
  return null;
}

function instamartDietNotice(diet: Diet | null): string | null {
  if (!diet || diet === "non_vegetarian") return null;
  return "Instamart live results do not include a diet or vegan field. Obvious non-compatible names were excluded, but verify ingredients and packaging before buying.";
}

export async function fetchFoodRecommendations(input: {
  actor: Actor;
  profile: Feature3Profile | null;
  today: TodaySummary | null;
  query: string;
  budgetPaise: number | null;
  diet: Diet | null;
  proteinGapG: number | null;
  resultLimit: number;
}): Promise<ServiceSearchResult> {
  const fetchedAt = new Date().toISOString();
  const context = foodContext(input.profile, input.today, input);
  const dishQuery = input.query.trim() || "healthy meal";
  const vegFilter = foodVegFilter(context.diet);
  const addressId = await resolveSwiggyAddressId();
  const dishes = await searchDishes({
    query: dishQuery,
    addressId,
    ...(vegFilter !== undefined ? { vegFilter: vegFilter as 0 | 1 } : {}),
  });

  const candidates = dishes.map((dish) => ({
    dish,
    nutrition: estimateFromLiveName(dish.name),
  }));
  const ranked = rankFoodCandidates(candidates, context);

  const cards: RecommendationCard[] = ranked.map((entry) => ({
    id: entry.dish.id,
    vertical: "food",
    name: entry.dish.name,
    restaurantName: entry.dish.restaurantName || undefined,
    pricePaise: entry.dish.pricePaise,
    priceBasis: "item_price",
    etaMinutes:
      entry.dish.etaMinutes && entry.dish.etaMinutes > 0
        ? entry.dish.etaMinutes
        : undefined,
    rating:
      entry.dish.restaurantRating && entry.dish.restaurantRating > 0
        ? entry.dish.restaurantRating
        : undefined,
    isVeg: entry.dish.isVeg,
    imageUrl: entry.dish.imageUrl,
    description: entry.dish.description,
    why: entry.reasons,
    fetchedAt,
    nutritionEstimate: entry.nutrition,
    allergenWarning: allergenWarningFor("food"),
    cart:
      entry.dish.restaurantId && entry.dish.id
        ? {
            restaurantId: entry.dish.restaurantId,
            menuItemId: entry.dish.id,
          }
        : undefined,
    live: true,
    score: entry.score,
  }));

  const notices: string[] = [];
  if (dishes.length === 0) {
    notices.push(
      "No live Food results were returned for that query. Try a broader dish or cuisine search, or relax the budget.",
    );
  } else if (cards.length === 0) {
    notices.push(
      "Live Food results were returned, but none fit the current budget/diet filters. Try relaxing the budget or filters.",
    );
  }
  const dietNotice = dietVerificationNotice(context.diet);
  if (dietNotice) notices.push(dietNotice);
  const notice = notices.length > 0 ? notices.join(" ") : undefined;

  return {
    vertical: "food",
    cards,
    liveCount: dishes.length,
    fetchedAt,
    notice,
  };
}

function bestInStockVariant(
  product: InstamartProduct,
): InstamartVariant | null {
  const inStock = product.variants
    .filter((variant) => variant.inStock && variant.pricePaise > 0)
    .sort((a, b) => a.pricePaise - b.pricePaise);
  return inStock[0] ?? null;
}

export async function fetchInstamartRecommendations(input: {
  actor: Actor;
  profile: Feature3Profile | null;
  today: TodaySummary | null;
  query: string;
  budgetPaise: number | null;
  diet: Diet | null;
  proteinGapG: number | null;
  resultLimit: number;
}): Promise<ServiceSearchResult> {
  const fetchedAt = new Date().toISOString();
  const context = foodContext(input.profile, input.today, input);
  const query = input.query.trim() || "healthy snacks";
  const addressId = await resolveSwiggyAddressId();
  const products = await searchProducts({
    query,
    addressId,
  });

  const candidates: Array<{
    product: InstamartProduct;
    variant: InstamartVariant;
    nutrition: NutritionEstimate;
  }> = [];
  for (const product of products) {
    const variant = bestInStockVariant(product);
    if (!variant) continue;
    candidates.push({
      product,
      variant,
      nutrition: estimateFromLiveName(product.name, variant.label),
    });
  }
  const ranked = rankInstamartCandidates(candidates, context);

  const cards: RecommendationCard[] = ranked.map((entry) => ({
    id: `${entry.product.productId}:${entry.variant.spinId}`,
    vertical: "instamart",
    name: entry.product.brand
      ? `${entry.product.name} (${entry.product.brand})`
      : entry.product.name,
    pricePaise: entry.variant.pricePaise,
    priceBasis: "variant_price",
    variantLabel: entry.variant.label,
    imageUrl: entry.product.imageUrl,
    inStock: true,
    why: entry.reasons,
    fetchedAt,
    nutritionEstimate: entry.nutrition,
    allergenWarning: allergenWarningFor("instamart"),
    cart:
      entry.variant.spinId && entry.variant.skuId
        ? {
            spinId: entry.variant.spinId,
            skuId: entry.variant.skuId,
          }
        : undefined,
    live: true,
    score: entry.score,
  }));

  const notices: string[] = [];
  if (products.length === 0) {
    notices.push(
      "No live Instamart products were returned for that query. Try a broader snack or grocery search, or relax the budget.",
    );
  } else if (cards.length === 0) {
    notices.push(
      "Live Instamart products were returned, but none had an in-stock variant within the current budget filters. Try relaxing the budget.",
    );
  }
  const dietNotice = instamartDietNotice(context.diet);
  if (dietNotice) notices.push(dietNotice);
  const notice = notices.length > 0 ? notices.join(" ") : undefined;

  return {
    vertical: "instamart",
    cards,
    liveCount: products.length,
    fetchedAt,
    notice,
  };
}

export async function fetchDineoutRecommendations(input: {
  actor: Actor;
  today: TodaySummary | null;
  query: string;
  proteinGapG: number | null;
  resultLimit: number;
}): Promise<ServiceSearchResult> {
  const fetchedAt = new Date().toISOString();
  const query = input.query.trim() || "restaurants";
  const restaurants = await searchDineoutRestaurants({
    query,
    latitude: input.actor.campusLat,
    longitude: input.actor.campusLng,
    limit: 12,
  });
  const proteinGapG =
    input.proteinGapG ??
    (input.today
      ? Math.max(0, input.today.targets.proteinG - input.today.totals.proteinG)
      : null);
  const ranked = rankDineoutCandidates(restaurants, {
    query,
    proteinGapG,
    resultLimit: input.resultLimit,
  });

  const cards: RecommendationCard[] = ranked.map((entry) => ({
    id: entry.restaurant.id,
    vertical: "dineout",
    name: entry.restaurant.name,
    priceBasis: "not_returned",
    rating:
      entry.restaurant.avgRating && entry.restaurant.avgRating > 0
        ? entry.restaurant.avgRating
        : undefined,
    areaName: entry.restaurant.areaName,
    cuisines: entry.restaurant.cuisines,
    distanceKm: entry.restaurant.distanceKm,
    why: entry.reasons,
    fetchedAt,
    nutritionEstimate: {
      source: "unavailable",
      note: "Dineout search returns no menu, price, or nutrition data. Only returned fields are shown; verify with the restaurant.",
    },
    allergenWarning: allergenWarningFor("dineout"),
    live: true,
    score: entry.score,
  }));

  let notice: string | undefined;
  if (restaurants.length === 0) {
    notice =
      "No live Dineout restaurants were returned for that query. Try a broader cuisine or area search.";
  }

  return {
    vertical: "dineout",
    cards,
    liveCount: restaurants.length,
    fetchedAt,
    notice,
  };
}

export async function addFoodRecommendationToDiary(input: {
  userId: string;
  externalId: string;
  mealSlot?: MealSlot;
}): Promise<{ id: string; mealSlot: MealSlot }> {
  const db = getFeature3Db();
  const { data, error } = await db
    .from("feature3_recommendations")
    .select("*")
    .eq("user_id", input.userId)
    .eq("vertical", "food")
    .eq("external_id", input.externalId)
    .order("fetched_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Recommendation load failed: ${error.message}`);
  if (!data) {
    throw new Feature3Error(
      "NOT_FOUND",
      "That live recommendation is no longer available. Ask Nutri again for a current option.",
    );
  }
  const row = asRecord(data);
  const nutrition = asRecord(row.nutrition_estimate);
  const source = asString(nutrition.source);
  const calories = asNumber(nutrition.calories, Number.NaN);
  const proteinG = asNumber(nutrition.proteinG, Number.NaN);
  const carbsG = asNumber(nutrition.carbsG, Number.NaN);
  const fatG = asNumber(nutrition.fatG, Number.NaN);
  if (
    source === "unavailable" ||
    !Number.isFinite(calories) ||
    !Number.isFinite(proteinG) ||
    !Number.isFinite(carbsG) ||
    !Number.isFinite(fatG)
  ) {
    throw new Feature3Error(
      "UNSUPPORTED",
      "This live item has no nutrition estimate. Log it manually if you want to track it.",
    );
  }
  const nutritionSource =
    source === "reference_estimate" || source === "label_data"
      ? source
      : "ai_estimate";
  const mealSlot = input.mealSlot ?? nextMealSlot();
  const pricePaise = Math.max(0, Math.round(asNumber(row.price_paise)));
  const inputToSave: SaveMealInput = {
    consumedAt: new Date().toISOString(),
    mealSlot,
    source: "manual",
    inputText: `Added from live Food recommendation: ${asString(row.name, "Dish")}`,
    imageSha256: null,
    isMessMeal: false,
    spendPaise: pricePaise,
    items: [
      {
        name: asString(row.name, "Recommended dish"),
        quantityText: "1 serving",
        quantity: 1,
        unit: "serving",
        calories: Math.max(0, calories),
        proteinG: Math.max(0, proteinG),
        carbsG: Math.max(0, carbsG),
        fatG: Math.max(0, fatG),
        compositionKey: null,
        nutritionSource,
        confidence: null,
        pricePaise,
      },
    ],
  };
  const meal = await saveMealLog(
    input.userId,
    inputToSave,
    estimationQualityFor(inputToSave.items),
  );
  return { id: meal.id, mealSlot };
}

export function describeMcpFailure(error: unknown): string {
  if (error instanceof Feature3Error) return error.message;
  if (error instanceof McpError) {
    switch (error.code) {
      case "AUTH_REQUIRED":
        return "Connect or reconnect Swiggy, then try again.";
      case "RATE_LIMITED":
        return "Swiggy is getting a lot of requests right now. Wait a moment and try again.";
      case "TIMEOUT":
        return "Swiggy took too long to respond. Please try again.";
      case "UNAVAILABLE":
        return "Swiggy isn't responding right now. Please try again shortly.";
      case "INVALID_RESPONSE":
        return "Swiggy returned something unexpected. Try again.";
      case "TOOL_ERROR":
        return "Swiggy couldn't complete that request. Try again.";
      default:
        return "Swiggy couldn't complete that request. Please try again.";
    }
  }
  return "Swiggy couldn't complete that request. Please try again.";
}
