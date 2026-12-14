import { describe, expect, it, vi } from "vitest";
import { searchRestaurants } from "@/shared/mcp/tools/food";
import { visionJson } from "@/shared/nim/client";
import {
  analyzeWithCache,
  createScanResult,
  type AnalysisDependencies,
} from "@/features/feature-1/lib/analysis";
import { DEMO_DISHES, DEMO_MENU } from "@/features/feature-1/lib/fixtures";
import { MENU_SYSTEM_PROMPT, MENU_USER_PROMPT } from "@/features/feature-1/lib/prompts";
import { ScanCache } from "@/features/feature-1/lib/scan-cache";
import { messMenuSchema, type ScanResult } from "@/features/feature-1/lib/schema";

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
});
