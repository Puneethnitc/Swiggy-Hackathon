"use server";

import { z } from "zod";
import { getCampusProfile } from "@/shared/auth/profile";
import { clientEnv, getMcpConfig, getNimConfig } from "@/shared/config/env";
import { sha256Hex } from "@/shared/lib/hash";
import {
  getAddresses,
  getRestaurantMenu,
  searchDishes,
  searchRestaurants,
} from "@/shared/mcp/tools/food";
import type { Dish, Restaurant, StoreMenu } from "@/shared/mcp/tools/types";
import { visionJson } from "@/shared/nim/client";
import {
  analyzeWithCache,
  buildScanCacheKey,
} from "@/features/feature-1/lib/analysis";
import {
  MAX_DATA_URL_LENGTH,
  MAX_IMAGE_BYTES,
  SCAN_CACHE_LIMIT,
  SCAN_RESULT_VERSION,
} from "@/features/feature-1/lib/constants";
import { MENU_SYSTEM_PROMPT, MENU_USER_PROMPT } from "@/features/feature-1/lib/prompts";
import { ScanCache } from "@/features/feature-1/lib/scan-cache";
import {
  analyzeMenuInputSchema,
  messMenuSchema,
  scanResultSchema,
  type AnalyzeMenuInput,
  type AnalyzeMenuResponse,
  type MessMenu,
  type ScanResult,
} from "@/features/feature-1/lib/schema";

const scanCache = new ScanCache<ScanResult>(SCAN_CACHE_LIMIT);
const restaurantMenuCache = new ScanCache<StoreMenu>(40);

const rawMessMenuSchema = z.object({
  messName: z.string().trim().optional(),
  day: z.string().trim().optional(),
  meals: z
    .array(
      z.object({
        name: z.string().trim().optional(),
        window: z.string().trim().optional(),
        items: z.array(z.string().trim().min(1).max(100)).min(1).max(20),
      }),
    )
    .min(1)
    .max(6),
  confidence: z.number().min(0).max(1).optional(),
});

function inferMealWindow(mealName: string): string {
  const lower = mealName.toLowerCase();
  if (lower.includes("breakfast")) return "08:00–10:00";
  if (lower.includes("dinner")) return "19:00–21:00";
  if (lower.includes("snack") || lower.includes("tea")) return "16:30–18:00";
  return "12:30–14:30";
}

function normalizeMenu(raw: z.infer<typeof rawMessMenuSchema>): MessMenu {
  return messMenuSchema.parse({
    messName: raw.messName && raw.messName.length > 0 ? raw.messName.slice(0, 120) : "Hostel Mess",
    day: raw.day && raw.day.length > 0 ? raw.day.slice(0, 30) : "Today",
    meals: raw.meals.map((meal, index) => {
      const name =
        meal.name && meal.name.length > 0
          ? meal.name.slice(0, 60)
          : index === 0
            ? "Lunch"
            : `Meal ${index + 1}`;
      const window =
        meal.window && meal.window.length >= 3
          ? meal.window.slice(0, 40)
          : inferMealWindow(name);
      return { name, window, items: meal.items };
    }),
    confidence: raw.confidence ?? 0.85,
  });
}

function mergeDish(
  dish: Dish,
  restaurants: Map<string, Restaurant>,
  fallbackRestaurant?: Restaurant,
): Dish {
  const restaurant = restaurants.get(dish.restaurantId) ?? fallbackRestaurant;
  return {
    ...dish,
    etaMinutes: dish.etaMinutes ?? restaurant?.etaMinutes,
    restaurantRating: dish.restaurantRating ?? restaurant?.avgRating,
  };
}

async function discoverMenuDishes(
  queries: string[],
  maxEtaMinutes: number,
  mode: "mock" | "live",
): Promise<Dish[]> {
  let addressId: string | undefined;
  if (mode === "live") {
    try {
      const addresses = await getAddresses();
      addressId = addresses[0]?.id;
    } catch {
      // Guest / campus-coordinate fallback when no saved Swiggy address is available.
    }
  }

  const location = addressId ? { addressId } : {};
  const restaurants = new Map<string, Restaurant>();
  const collected = new Map<string, Dish>();
  const addDish = (dish: Dish, fallbackRestaurant?: Restaurant) => {
    const merged = mergeDish(dish, restaurants, fallbackRestaurant);
    const key = `${merged.restaurantId}:${merged.id}`;
    const existing = collected.get(key);
    if (!existing || (existing.etaMinutes === undefined && merged.etaMinutes !== undefined)) {
      collected.set(key, merged);
    }
  };

  let anySuccess = false;
  let lastError: unknown = null;

  for (const query of queries.slice(0, 2)) {
    try {
      const found = await searchRestaurants({ query, ...location });
      anySuccess = true;
      for (const restaurant of found.restaurants) {
        restaurants.set(restaurant.id, restaurant);
      }
      for (const dish of found.dishes) {
        addDish(dish);
      }
    } catch (error) {
      lastError = error;
    }
  }

  if (!anySuccess && lastError) {
    throw lastError;
  }

  const topRestaurants = Array.from(restaurants.values())
    .filter(
      (restaurant) =>
        restaurant.id.trim().length > 0 &&
        (restaurant.etaMinutes === undefined || restaurant.etaMinutes <= maxEtaMinutes),
    )
    .sort(
      (left, right) =>
        (left.etaMinutes ?? 99) - (right.etaMinutes ?? 99) ||
        (right.avgRating ?? 0) - (left.avgRating ?? 0),
    )
    .slice(0, 3);

  for (const restaurant of topRestaurants) {
    try {
      const cacheKey = `${mode}:${addressId ?? "campus"}:${restaurant.id}`;
      const { value: menu } = await restaurantMenuCache.resolve(cacheKey, () =>
        getRestaurantMenu({ restaurantId: restaurant.id, ...location }),
      );
      for (const section of menu.sections) {
        for (const dish of section.items) {
          addDish(dish, restaurant);
        }
      }
    } catch {
      // Keep dishes already discovered from restaurant search if one menu call fails.
    }
  }

  const secondaryQuery = queries[1] ?? queries[0];
  if (secondaryQuery && collected.size < 6) {
    try {
      const searched = await searchDishes({ query: secondaryQuery, ...location });
      for (const dish of searched) {
        addDish(dish);
      }
    } catch {
      // Non-fatal; restaurant search and menu retrieval already populated candidates.
    }
  }

  return Array.from(collected.values());
}

export async function analyzeMenuImage(
  rawInput: AnalyzeMenuInput,
): Promise<AnalyzeMenuResponse> {
  const parsedInput = analyzeMenuInputSchema.safeParse(rawInput);
  if (!parsedInput.success || parsedInput.data.imageDataUrl.length > MAX_DATA_URL_LENGTH) {
    return {
      ok: false,
      error: {
        code: "INVALID_IMAGE",
        message: "The compressed image is invalid or too large. Retake the photo and retry.",
        retryable: true,
      },
    };
  }

  const input = parsedInput.data;
  const match = input.imageDataUrl.match(/^data:image\/jpeg;base64,([a-zA-Z0-9+/]+={0,2})$/);
  if (!match) {
    return {
      ok: false,
      error: {
        code: "INVALID_IMAGE",
        message: "Use a readable JPG or PNG menu photo.",
        retryable: true,
      },
    };
  }

  try {
    const bytes = Buffer.from(match[1], "base64");
    if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) {
      return {
        ok: false,
        error: {
          code: "INVALID_IMAGE",
          message: "The compressed photo is empty or too large. Retake it and retry.",
          retryable: true,
        },
      };
    }
    const actualHash = await sha256Hex(bytes);
    if (actualHash !== input.imageHash) {
      return {
        ok: false,
        error: {
          code: "HASH_MISMATCH",
          message: "The image changed during upload. Prepare the photo again.",
          retryable: true,
        },
      };
    }

    // The signed demo Campus Pass isolates cached scans without persisting PII.
    const profile = await getCampusProfile();
    const owner = profile ? await sha256Hex(profile.email) : "guest";
    const nimMode = getNimConfig().mode;
    const mcpMode = getMcpConfig().mode;
    const result = await analyzeWithCache(
      {
        ...input,
        cacheKey: buildScanCacheKey({
          version: SCAN_RESULT_VERSION,
          nimMode,
          mcpMode,
          owner,
          imageHash: input.imageHash,
        }),
      },
      scanCache,
      {
        parseMenu: async (imageDataUrl) => {
          const parsed = await visionJson({
            imageDataUrl,
            systemPrompt: MENU_SYSTEM_PROMPT,
            userPrompt: MENU_USER_PROMPT,
            schema: rawMessMenuSchema,
          });
          return { menu: normalizeMenu(parsed.data), mode: parsed.mode };
        },
        searchDishes: async (query, context) => {
          const queries = context?.queries.length ? context.queries : [query];
          const dishes = await discoverMenuDishes(
            queries,
            clientEnv.escapeMaxEtaMinutes,
            mcpMode,
          );
          return { dishes, mode: mcpMode };
        },
        mcpMode,
        maxPricePaise: clientEnv.escapeMaxPricePaise,
        maxEtaMinutes: clientEnv.escapeMaxEtaMinutes,
      },
    );
    return { ok: true, result: scanResultSchema.parse(result) };
  } catch {
    return {
      ok: false,
      error: {
        code: "SCAN_FAILED",
        message: "MessPass could not finish this scan. Your photo is still here; please retry.",
        retryable: true,
      },
    };
  }
}
