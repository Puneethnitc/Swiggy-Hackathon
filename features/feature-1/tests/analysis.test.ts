import { describe, expect, it, vi } from "vitest";
import { getRestaurantMenu, searchRestaurants } from "@/shared/mcp/tools/food";
import { visionJson } from "@/shared/nim/client";
import {
  analyzeWithCache,
  buildScanCacheKey,
  createScanResult,
  type AnalysisDependencies,
} from "@/features/feature-1/lib/analysis";
import { SCAN_RESULT_VERSION } from "@/features/feature-1/lib/constants";
import { DEMO_DISHES, DEMO_MENU } from "@/features/feature-1/lib/fixtures";
import { MENU_SYSTEM_PROMPT, MENU_USER_PROMPT } from "@/features/feature-1/lib/prompts";
import { ScanCache } from "@/features/feature-1/lib/scan-cache";
import { messMenuSchema, type MessMenu, type ScanResult } from "@/features/feature-1/lib/schema";

const HASH = "a".repeat(64);
const NOW = () => new Date("2026-12-14T12:00:00.000Z");
const mockDependencies: AnalysisDependencies = {
  parseMenu: async (imageDataUrl) => {
    const parsed = await visionJson({
      imageDataUrl,
      systemPrompt: MENU_SYSTEM_PROMPT,
      userPrompt: MENU_USER_PROMPT,
      schema: messMenuSchema,
    });
    return { menu: parsed.data, mode: parsed.mode };
  },
  searchDishes: async (query) => {
    const result = await searchRestaurants({ query });
    return { dishes: result.dishes, mode: "mock" };
  },
  maxPricePaise: 12000,
  maxEtaMinutes: 20,
  now: NOW,
};

describe("menu analysis", () => {
  it("completes the real shared-mock path with three full deals within eight seconds", async () => {
    const started = performance.now();
    const result = await createScanResult(
      { imageHash: HASH, imageDataUrl: "data:image/jpeg;base64,bW9jaw==", localMinutes: 13 * 60 },
      mockDependencies,
    );
    const elapsed = performance.now() - started;
    expect(result.menuSource).toBe("mock");
    expect(result.dealSource).toBe("mock");
    expect(result.deals).toHaveLength(3);
    expect(result.worstMeal.verdict).toBe("Soya chunks again?");
    for (const deal of result.deals) {
      expect(deal.pricePaise).toBeLessThanOrEqual(12000);
      expect(deal.etaMinutes).toBeLessThanOrEqual(20);
      expect(deal.name).toBeTruthy();
      expect(deal.restaurantName).toBeTruthy();
      expect(deal.whyNow).toBeTruthy();
    }
    expect(elapsed).toBeLessThan(8000);
  }, 10_000);

  it.each(["RATE_LIMITED", "TIMEOUT"])("falls back visibly on NIM %s", async (code) => {
    const result = await createScanResult(
      { imageHash: HASH, imageDataUrl: "unused" },
      {
        ...mockDependencies,
        parseMenu: async () => {
          throw Object.assign(new Error(code), { code });
        },
      },
    );
    expect(result.menuSource).toBe("fixture");
    expect(result.menu).toEqual(DEMO_MENU);
    expect(result.warnings[0]).toMatchObject({ kind: "menu", code, retryable: true });
    expect(result.deals).toHaveLength(3);
  });

  it("keeps three labeled demo deals when Food search is rate-limited", async () => {
    const result = await createScanResult(
      { imageHash: HASH, imageDataUrl: "unused" },
      {
        ...mockDependencies,
        searchDishes: async () => {
          throw Object.assign(new Error("rate limited"), { code: "RATE_LIMITED" });
        },
      },
    );
    expect(result.dealSource).toBe("fixture");
    expect(result.deals).toHaveLength(3);
    expect(result.warnings).toContainEqual(
      expect.objectContaining({ kind: "deals", code: "RATE_LIMITED", retryable: true }),
    );
  });

  it("makes zero additional parser calls for a cached image hash", async () => {
    const cache = new ScanCache<ScanResult>();
    const parseMenu = vi.fn(async () => ({ menu: DEMO_MENU, mode: "live" as const }));
    const searchDishes = vi.fn(async () => ({ dishes: DEMO_DISHES, mode: "live" as const }));
    const dependencies = { ...mockDependencies, parseMenu, searchDishes };
    const input = { cacheKey: HASH, imageHash: HASH, imageDataUrl: "same-image" };

    const first = await analyzeWithCache(input, cache, dependencies);
    const second = await analyzeWithCache(input, cache, dependencies);
    expect(first.cached).toBe(false);
    expect(second.cached).toBe(true);
    expect(parseMenu).toHaveBeenCalledTimes(1);
    expect(searchDishes).toHaveBeenCalledTimes(1);

    await analyzeWithCache({ ...input, forceRefresh: true }, cache, dependencies);
    expect(parseMenu).toHaveBeenCalledTimes(2);
  });

  it("differentiates distinct image hashes in mock NIM mode and passes item queries", async () => {
    const queriesSeen: string[][] = [];
    const trackingDeps: AnalysisDependencies = {
      ...mockDependencies,
      searchDishes: async (query, context) => {
        queriesSeen.push(context?.queries ?? [query]);
        const found = await searchRestaurants({ query });
        const menu = await getRestaurantMenu({
          restaurantId: found.restaurants[0]!.id,
        });
        const etaMap = new Map(
          found.restaurants.map((restaurant) => [restaurant.id, restaurant]),
        );
        const merged = [
          ...found.dishes,
          ...menu.sections.flatMap((section) =>
            section.items.map((item) => ({
              ...item,
              etaMinutes: item.etaMinutes ?? etaMap.get(item.restaurantId)?.etaMinutes,
              restaurantRating:
                item.restaurantRating ?? etaMap.get(item.restaurantId)?.avgRating,
            })),
          ),
        ];
        return { dishes: merged, mode: "mock" };
      },
    };

    const first = await createScanResult(
      { imageHash: "a".repeat(64), imageDataUrl: "data:image/jpeg;base64,MQ==", localMinutes: 13 * 60 },
      trackingDeps,
    );
    const second = await createScanResult(
      { imageHash: "b".repeat(64), imageDataUrl: "data:image/jpeg;base64,Mg==", localMinutes: 13 * 60 },
      trackingDeps,
    );
    const third = await createScanResult(
      { imageHash: "c".repeat(64), imageDataUrl: "data:image/jpeg;base64,Mw==", localMinutes: 13 * 60 },
      trackingDeps,
    );

    const messNames = new Set([
      first.menu.messName,
      second.menu.messName,
      third.menu.messName,
    ]);
    expect(messNames.size).toBe(3);
    expect(first.menuSource).toBe("mock");
    expect(queriesSeen[0]?.length).toBeGreaterThan(0);
    expect(second.deals[0]?.whyNow).not.toBe(first.deals[0]?.whyNow);
  });

  it("never fabricates fixture deals in live mode when fewer than three dishes qualify", async () => {
    const potatoMenu: MessMenu = {
      messName: "Hostel 4 Live",
      day: "Tuesday",
      meals: [
        {
          name: "Lunch",
          window: "12:30–14:30",
          items: ["Rice", "Dal", "Chapati", "Potato curry"],
        },
      ],
      confidence: 0.95,
    };

    const result = await createScanResult(
      { imageHash: "d".repeat(64), imageDataUrl: "unused", localMinutes: 13 * 60 },
      {
        parseMenu: async () => ({ menu: potatoMenu, mode: "live" }),
        searchDishes: async (_query, context) => {
          expect(context?.messItems).toEqual(["Rice", "Dal", "Chapati", "Potato curry"]);
          return {
            mode: "live",
            dishes: [
              {
                id: "live_1",
                name: "Paneer Tikka Roll",
                pricePaise: 11000,
                restaurantId: "live_rest_1",
                restaurantName: "Verified Campus Grill",
                restaurantRating: 4.5,
                etaMinutes: 17,
                isBestseller: true,
              },
              {
                id: "live_expensive",
                name: "Deluxe Thali",
                pricePaise: 18000,
                restaurantId: "live_rest_2",
                restaurantName: "Thali House",
                restaurantRating: 4.6,
                etaMinutes: 15,
              },
            ],
          };
        },
        mcpMode: "live",
        maxPricePaise: 12000,
        maxEtaMinutes: 20,
        now: NOW,
      },
    );

    expect(result.menuSource).toBe("live");
    expect(result.dealSource).toBe("live");
    expect(result.deals).toHaveLength(1);
    expect(result.deals[0]?.source).toBe("live");
    expect(result.warnings).toContainEqual(
      expect.objectContaining({ kind: "deals", code: "FEWER_LIVE_DEALS" }),
    );
  });

  it("scopes server cache keys by SCAN_RESULT_VERSION, nimMode, and mcpMode", async () => {
    const cache = new ScanCache<ScanResult>();
    const parseMenu = vi.fn(async () => ({ menu: DEMO_MENU, mode: "live" as const }));
    const searchDishes = vi.fn(async () => ({ dishes: DEMO_DISHES, mode: "live" as const }));
    const dependencies = { ...mockDependencies, parseMenu, searchDishes };

    const mockKey = buildScanCacheKey({
      version: SCAN_RESULT_VERSION,
      nimMode: "mock",
      mcpMode: "mock",
      owner: "guest",
      imageHash: HASH,
    });
    const liveNimKey = buildScanCacheKey({
      version: SCAN_RESULT_VERSION,
      nimMode: "live",
      mcpMode: "mock",
      owner: "guest",
      imageHash: HASH,
    });
    const liveBothKey = buildScanCacheKey({
      version: SCAN_RESULT_VERSION,
      nimMode: "live",
      mcpMode: "live",
      owner: "guest",
      imageHash: HASH,
    });
    const oldVersionKey = buildScanCacheKey({
      version: 1,
      nimMode: "mock",
      mcpMode: "mock",
      owner: "guest",
      imageHash: HASH,
    });

    expect(new Set([mockKey, liveNimKey, liveBothKey, oldVersionKey]).size).toBe(4);

    const first = await analyzeWithCache(
      { cacheKey: mockKey, imageHash: HASH, imageDataUrl: "same" },
      cache,
      dependencies,
    );
    const repeat = await analyzeWithCache(
      { cacheKey: mockKey, imageHash: HASH, imageDataUrl: "same" },
      cache,
      dependencies,
    );
    const switchedNim = await analyzeWithCache(
      { cacheKey: liveNimKey, imageHash: HASH, imageDataUrl: "same" },
      cache,
      dependencies,
    );
    const switchedMcp = await analyzeWithCache(
      { cacheKey: liveBothKey, imageHash: HASH, imageDataUrl: "same" },
      cache,
      dependencies,
    );

    expect(first.cached).toBe(false);
    expect(repeat.cached).toBe(true);
    expect(switchedNim.cached).toBe(false);
    expect(switchedMcp.cached).toBe(false);
    expect(parseMenu).toHaveBeenCalledTimes(3);
  });
});
