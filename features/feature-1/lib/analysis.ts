import type { Dish } from "@/shared/mcp/tools/types";
import {
  buildMenuSearchQueries,
  ensureThreeDeals,
  rankEscapeDeals,
  summarizeDealSource,
} from "@/features/feature-1/lib/deals";
import {
  DEMO_MENU,
  selectMockMenuForHash,
} from "@/features/feature-1/lib/fixtures";
import { SCAN_RESULT_VERSION } from "@/features/feature-1/lib/constants";
import { scoreMeals, selectWorstMeal } from "@/features/feature-1/lib/mess-score";
import { ScanCache } from "@/features/feature-1/lib/scan-cache";
import type {
  EscapeDeal,
  MessMenu,
  ScanResult,
  ScanWarning,
} from "@/features/feature-1/lib/schema";

export interface DishSearchContext {
  queries: string[];
  messItems: string[];
}

export interface AnalysisDependencies {
  parseMenu(imageDataUrl: string): Promise<{
    menu: MessMenu;
    mode: "mock" | "live";
  }>;
  searchDishes(
    query: string,
    context?: DishSearchContext,
  ): Promise<{
    dishes: Dish[];
    mode: "mock" | "live";
  }>;
  mcpMode?: "mock" | "live";
  maxPricePaise: number;
  maxEtaMinutes: number;
  now?: () => Date;
}

function codeOf(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  return "INVALID_RESPONSE";
}

function retryable(code: string): boolean {
  return ["RATE_LIMITED", "TIMEOUT", "UNAVAILABLE"].includes(code);
}

function menuWarning(error: unknown): ScanWarning {
  const code = codeOf(error);
  const reason =
    code === "RATE_LIMITED"
      ? "Live menu reading hit its rate limit."
      : code === "TIMEOUT"
        ? "Live menu reading timed out."
        : code === "AUTH_REQUIRED"
          ? "Live menu reading is missing credentials."
          : "The menu photo could not be parsed reliably.";
  return {
    kind: "menu",
    code,
    message: `${reason} A curated demo menu is shown; retry whenever you're ready.`,
    retryable: true,
  };
}

function dealsWarning(error: unknown, mcpMode: "mock" | "live"): ScanWarning {
  const code = codeOf(error);
  const reason =
    code === "RATE_LIMITED"
      ? "Food search hit its rate limit."
      : code === "TIMEOUT"
        ? "Food search timed out."
        : code === "AUTH_REQUIRED"
          ? "Swiggy live Food search needs OAuth authentication."
          : "Nearby Food results are unavailable.";
  return {
    kind: "deals",
    code,
    message:
      mcpMode === "live"
        ? `${reason} No demo dishes were fabricated in live mode; retry when ready.`
        : `${reason} Labeled demo deals keep the flow usable; retry for live results.`,
    retryable: retryable(code) || code === "AUTH_REQUIRED",
  };
}

export async function createScanResult(input: {
  imageHash: string;
  imageDataUrl: string;
  localMinutes?: number;
}, dependencies: AnalysisDependencies): Promise<ScanResult> {
  const warnings: ScanWarning[] = [];
  let menu: MessMenu;
  let menuSource: ScanResult["menuSource"];
  try {
    const parsed = await dependencies.parseMenu(input.imageDataUrl);
    menu =
      parsed.mode === "mock"
        ? selectMockMenuForHash(input.imageHash, parsed.menu)
        : parsed.menu;
    menuSource = parsed.mode;
  } catch (error) {
    menu = DEMO_MENU;
    menuSource = "fixture";
    warnings.push(menuWarning(error));
  }

  const mealScores = scoreMeals(menu.meals);
  const worstMeal = selectWorstMeal(mealScores, input.localMinutes);
  const worstMealItems =
    menu.meals.find(
      (meal) =>
        meal.name === worstMeal.mealName && meal.window === worstMeal.window,
    )?.items ??
    menu.meals[0]?.items ??
    [];
  const queries = buildMenuSearchQueries(worstMealItems, worstMeal.mealName);
  const rankingOptions = {
    maxPricePaise: dependencies.maxPricePaise,
    maxEtaMinutes: dependencies.maxEtaMinutes,
    messScore: worstMeal.score,
    worstMealName: worstMeal.mealName,
    messItems: worstMealItems,
  };

  let ranked: EscapeDeal[] = [];
  let searchMode: "mock" | "live" = dependencies.mcpMode ?? "mock";
  let searchFailed = false;
  try {
    const found = await dependencies.searchDishes(queries.join(" "), {
      queries,
      messItems: worstMealItems,
    });
    searchMode = found.mode;
    ranked = rankEscapeDeals(found.dishes, {
      ...rankingOptions,
      source: found.mode,
    });
  } catch (error) {
    searchFailed = true;
    warnings.push(dealsWarning(error, searchMode));
  }

  let deals: EscapeDeal[];
  let dealSource: ScanResult["dealSource"];
  if (searchMode === "live") {
    deals = ranked.slice(0, 3);
    dealSource = "live";
    if (!searchFailed && deals.length < 3) {
      const maxRupees = Math.round(dependencies.maxPricePaise / 100);
      warnings.push({
        kind: "deals",
        code: "FEWER_LIVE_DEALS",
        message:
          deals.length === 0
            ? `No verified Swiggy dishes matched ≤ ₹${maxRupees} and ≤ ${dependencies.maxEtaMinutes} min near campus for this menu.`
            : `Only ${deals.length} verified Swiggy ${deals.length === 1 ? "dish" : "dishes"} matched ≤ ₹${maxRupees} and ≤ ${dependencies.maxEtaMinutes} min near campus.`,
        retryable: false,
      });
    }
  } else {
    const filled = ensureThreeDeals(ranked, {
      ...rankingOptions,
      source: searchMode,
    });
    deals = filled.deals;
    dealSource = summarizeDealSource(deals);
    if (
      filled.addedFixtures > 0 &&
      !warnings.some((warning) => warning.kind === "deals")
    ) {
      warnings.push({
        kind: "deals",
        code: "PARTIAL_RESULTS",
        message: `${filled.addedFixtures} labeled demo ${filled.addedFixtures === 1 ? "deal completes" : "deals complete"} the three-card escape board.`,
        retryable: false,
      });
    }
  }

  return {
    version: SCAN_RESULT_VERSION,
    imageHash: input.imageHash,
    scannedAt: (dependencies.now?.() ?? new Date()).toISOString(),
    menu,
    menuSource,
    mealScores,
    worstMeal,
    deals,
    dealSource,
    warnings,
    cached: false,
  };
}

export function buildScanCacheKey(params: {
  version: number;
  nimMode: "mock" | "live";
  mcpMode: "mock" | "live";
  owner: string;
  imageHash: string;
}): string {
  return `${params.version}:${params.nimMode}:${params.mcpMode}:${params.owner}:${params.imageHash}`;
}

export async function analyzeWithCache(input: {
  cacheKey: string;
  imageHash: string;
  imageDataUrl: string;
  localMinutes?: number;
  forceRefresh?: boolean;
}, cache: ScanCache<ScanResult>, dependencies: AnalysisDependencies): Promise<ScanResult> {
  const { value, cached } = await cache.resolve(
    input.cacheKey,
    () => createScanResult(input, dependencies),
    input.forceRefresh,
  );
  return { ...value, cached };
}
