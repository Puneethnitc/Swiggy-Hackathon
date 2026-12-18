import { describe, expect, it } from "vitest";
import {
  foodVegFilter,
  isDietCompatible,
  rankDineoutCandidates,
  rankFoodCandidates,
  rankInstamartCandidates,
  resolveEffectiveDiet,
  type RankContext,
} from "@/features/feature-3/lib/rank";
import type {
  DineoutRestaurant,
  Dish,
  InstamartProduct,
  InstamartVariant,
} from "@/shared/mcp/tools/types";
import type { NutritionEstimate } from "@/features/feature-3/lib/types";

function dish(overrides: Partial<Dish> & { id: string; name: string }): Dish {
  return {
    pricePaise: 9000,
    restaurantId: "r1",
    restaurantName: "Campus Kitchen",
    ...overrides,
  };
}

function nutrition(overrides: Partial<NutritionEstimate> = {}): NutritionEstimate {
  return {
    calories: 420,
    proteinG: 18,
    carbsG: 45,
    fatG: 12,
    source: "reference_estimate",
    note: "reference estimate",
    ...overrides,
  };
}

function context(overrides: Partial<RankContext> = {}): RankContext {
  return {
    remainingBudgetPaise: 15000,
    effectiveBudgetPaise: 15000,
    proteinGapG: 30,
    remainingCalories: 800,
    diet: "vegetarian",
    loggedFoodNames: [],
    resultLimit: 3,
    ...overrides,
  };
}

function instamartVariant(
  overrides: Partial<InstamartVariant> & { spinId: string; skuId: string },
): InstamartVariant {
  return {
    label: "100 g",
    pricePaise: 4000,
    inStock: true,
    ...overrides,
  };
}

function product(
  id: string,
  name: string,
  variants: InstamartVariant[],
): InstamartProduct {
  return { productId: id, name, brand: "Brand", variants };
}

describe("deterministic recommendation ranking", () => {
  it("returns exactly three primary recommendations when enough live options exist", () => {
    const candidates = Array.from({ length: 6 }, (_, index) => ({
      dish: dish({
        id: `d${index}`,
        name: `Dish ${String.fromCharCode(65 + index)}`,
        pricePaise: 6000 + index * 1000,
        restaurantRating: 4.1 + index * 0.05,
      }),
      nutrition: nutrition({ proteinG: 10 + index }),
    }));
    const result = rankFoodCandidates(candidates, context({ resultLimit: 5 }));
    expect(result).toHaveLength(3);
    expect(result.map((item) => item.score)).toEqual(
      [...result.map((item) => item.score)].sort((a, b) => b - a),
    );
  });

  it("filters items over budget and non-veg items for vegetarians", () => {
    const result = rankFoodCandidates(
      [
        {
          dish: dish({ id: "ok", name: "Paneer bowl", pricePaise: 12000 }),
          nutrition: nutrition(),
        },
        {
          dish: dish({ id: "too-expensive", name: "Paneer platter", pricePaise: 18000 }),
          nutrition: nutrition(),
        },
        {
          dish: dish({
            id: "non-veg",
            name: "Chicken bowl",
            pricePaise: 10000,
            isVeg: false,
          }),
          nutrition: nutrition(),
        },
        {
          dish: dish({ id: "unknown-veg", name: "Dal bowl", pricePaise: 7000 }),
          nutrition: nutrition(),
        },
      ],
      context({ diet: "vegetarian" }),
    );
    expect(result.map((item) => item.dish.id)).toContain("ok");
    expect(result.map((item) => item.dish.id)).toContain("unknown-veg");
    expect(result.map((item) => item.dish.id)).not.toContain("too-expensive");
    expect(result.map((item) => item.dish.id)).not.toContain("non-veg");
  });

  it("rejects explicitly non-veg dishes for eggetarians", () => {
    expect(isDietCompatible("eggetarian", false, "Chicken biryani")).toBe(
      false,
    );
    const result = rankFoodCandidates(
      [
        {
          dish: dish({
            id: "non-veg",
            name: "Chicken biryani",
            isVeg: false,
          }),
          nutrition: nutrition(),
        },
        {
          dish: dish({ id: "egg", name: "Egg curry", isVeg: true }),
          nutrition: nutrition(),
        },
      ],
      context({ diet: "eggetarian" }),
    );
    expect(result.map((item) => item.dish.id)).toEqual(["egg"]);
  });

  it("rejects obvious dairy and egg items for vegans", () => {
    for (const name of [
      "Paneer bowl",
      "Milk tea",
      "Curd rice",
      "Egg curry",
      "Honey oats",
    ]) {
      expect(isDietCompatible("vegan", true, name)).toBe(false);
    }
    expect(isDietCompatible("vegan", true, "Dal bowl")).toBe(true);
  });

  it("never lets a request relax the saved profile diet", () => {
    expect(resolveEffectiveDiet("vegetarian", "non_vegetarian")).toBe(
      "vegetarian",
    );
    expect(resolveEffectiveDiet("vegan", "eggetarian")).toBe("vegan");
    expect(resolveEffectiveDiet("eggetarian", "vegan")).toBe("vegan");
    expect(resolveEffectiveDiet("non_vegetarian", "vegetarian")).toBe(
      "vegetarian",
    );
  });

  it("uses the effective diet for the Food vegFilter", () => {
    expect(foodVegFilter("vegetarian")).toBe(1);
    expect(foodVegFilter("vegan")).toBe(1);
    expect(foodVegFilter("eggetarian")).toBe(1);
    expect(foodVegFilter("non_vegetarian")).toBeUndefined();
    expect(foodVegFilter(null)).toBeUndefined();
    expect(foodVegFilter(resolveEffectiveDiet("vegetarian", "non_vegetarian"))).toBe(1);
  });

  it("prefers higher protein when the user has a protein gap", () => {
    const result = rankFoodCandidates(
      [
        {
          dish: dish({ id: "rice", name: "Rice bowl" }),
          nutrition: nutrition({ proteinG: 3 }),
        },
        {
          dish: dish({ id: "paneer", name: "Paneer bowl" }),
          nutrition: nutrition({ proteinG: 18 }),
        },
      ],
      context({ proteinGapG: 30 }),
    );
    expect(result[0].dish.id).toBe("paneer");
    expect(result[0].reasons.join(" ")).toMatch(/protein/i);
  });

  it("sorts deterministically on score ties by name then id", () => {
    const unavailable = nutrition({ source: "unavailable", note: "none", calories: undefined, proteinG: undefined, carbsG: undefined, fatG: undefined });
    const result = rankFoodCandidates(
      [
        { dish: dish({ id: "2", name: "Beta" }), nutrition: unavailable },
        { dish: dish({ id: "1", name: "Alpha" }), nutrition: unavailable },
      ],
      context({
        effectiveBudgetPaise: null,
        remainingBudgetPaise: null,
        proteinGapG: null,
        remainingCalories: null,
        diet: null,
      }),
    );
    expect(result.map((item) => item.dish.name)).toEqual(["Alpha", "Beta"]);
  });

  it("penalizes dishes similar to food already logged today", () => {
    const result = rankFoodCandidates(
      [
        {
          dish: dish({ id: "repeat", name: "Paneer bowl" }),
          nutrition: nutrition(),
        },
        {
          dish: dish({ id: "new", name: "Dal bowl" }),
          nutrition: nutrition(),
        },
      ],
      context({ loggedFoodNames: ["paneer"] }),
    );
    expect(result[0].dish.id).toBe("new");
    expect(result.find((item) => item.dish.id === "repeat")?.reasons.join(" ")).toMatch(/already logged/i);
  });

  it("filters Instamart variants by stock, price, and duplicates product", () => {
    const p1 = product("p1", "Roasted chana", [
      instamartVariant({ spinId: "s1", skuId: "k1", pricePaise: 3000 }),
      instamartVariant({ spinId: "s2", skuId: "k2", pricePaise: 2500 }),
      instamartVariant({ spinId: "s3", skuId: "k3", pricePaise: 2000, inStock: false }),
    ]);
    const p2 = product("p2", "Expensive nuts", [
      instamartVariant({ spinId: "s4", skuId: "k4", pricePaise: 25000 }),
    ]);
    const p3 = product("p3", "Sprouts", [
      instamartVariant({ spinId: "s5", skuId: "k5", pricePaise: 3500 }),
    ]);
    const result = rankInstamartCandidates(
      [
        { product: p1, variant: p1.variants[0], nutrition: nutrition({ proteinG: 12 }) },
        { product: p1, variant: p1.variants[1], nutrition: nutrition({ proteinG: 12 }) },
        { product: p1, variant: p1.variants[2], nutrition: nutrition({ proteinG: 12 }) },
        { product: p2, variant: p2.variants[0], nutrition: nutrition({ proteinG: 20 }) },
        { product: p3, variant: p3.variants[0], nutrition: nutrition({ proteinG: 8 }) },
      ],
      context({ effectiveBudgetPaise: 5000, resultLimit: 3 }),
    );
    expect(result).toHaveLength(2);
    expect(new Set(result.map((item) => item.product.productId)).size).toBe(2);
    expect(result.every((item) => item.variant.inStock)).toBe(true);
    expect(result.every((item) => item.variant.pricePaise <= 5000)).toBe(true);
    expect(result[0].reasons.join(" ")).toMatch(/in stock/i);
  });

  it("filters obvious non-vegan Instamart names without claiming live verification", () => {
    const paneer = product("paneer", "Paneer cubes", [
      instamartVariant({ spinId: "s1", skuId: "k1" }),
    ]);
    const dal = product("dal", "Dal packet", [
      instamartVariant({ spinId: "s2", skuId: "k2" }),
    ]);
    const result = rankInstamartCandidates(
      [
        { product: paneer, variant: paneer.variants[0], nutrition: nutrition() },
        { product: dal, variant: dal.variants[0], nutrition: nutrition() },
      ],
      context({ diet: "vegan" }),
    );
    expect(result.map((item) => item.product.productId)).toEqual(["dal"]);
  });

  it("ranks Dineout only from returned fields and states limitations", () => {
    const restaurants: DineoutRestaurant[] = [
      {
        id: "r2",
        name: "Low Rated Cafe",
        cuisines: ["Cafe"],
        avgRating: 3.5,
        areaName: "Near Campus",
        distanceKm: 3,
      },
      {
        id: "r1",
        name: "High Rated Thali",
        cuisines: ["North Indian", "Thali"],
        avgRating: 4.6,
        areaName: "Campus Road",
        distanceKm: 1.2,
      },
    ];
    const result = rankDineoutCandidates(restaurants, {
      query: "thali",
      proteinGapG: 25,
      resultLimit: 3,
    });
    expect(result[0].restaurant.id).toBe("r1");
    expect(result[0].reasons.join(" ")).toMatch(/4.6/);
    expect(result[0].reasons.join(" ")).toMatch(/Dish-level protein ranking unavailable/i);
    expect(Object.keys(result[0].restaurant)).not.toContain("pricePaise");
  });
});
