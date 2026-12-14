import type { Dish } from "@/shared/mcp/tools/types";
import {
  ensureThreeDeals,
  rankEscapeDeals,
  summarizeDealSource,
} from "@/features/feature-1/lib/deals";
import { DEMO_MENU } from "@/features/feature-1/lib/fixtures";
import { SCAN_RESULT_VERSION } from "@/features/feature-1/lib/constants";
import { scoreMeals, selectWorstMeal } from "@/features/feature-1/lib/mess-score";
import { ScanCache } from "@/features/feature-1/lib/scan-cache";
import type {
  MessMenu,
  ScanResult,
  ScanWarning,
} from "@/features/feature-1/lib/schema";

export interface AnalysisDependencies {
  parseMenu(imageDataUrl: string): Promise<{
    menu: MessMenu;
    mode: "mock" | "live";
  }>;
  searchDishes(query: string): Promise<{
    dishes: Dish[];
    mode: "mock" | "live";
  }>;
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

function dealsWarning(error: unknown): ScanWarning {
  const code = codeOf(error);
  const reason =
    code === "RATE_LIMITED"
      ? "Food search hit its rate limit."
      : code === "TIMEOUT"
        ? "Food search timed out."
        : "Nearby Food results are unavailable.";
  return {
    kind: "deals",
    code,
    message: `${reason} Labeled demo deals keep the flow usable; retry for live results.`,
    retryable: retryable(code),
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
    menu = parsed.menu;
    menuSource = parsed.mode;
  } catch (error) {
    menu = DEMO_MENU;
    menuSource = "fixture";
    warnings.push(menuWarning(error));
  }

  const mealScores = scoreMeals(menu.meals);
  const worstMeal = selectWorstMeal(mealScores, input.localMinutes);
  const rankingOptions = {
    maxPricePaise: dependencies.maxPricePaise,
    maxEtaMinutes: dependencies.maxEtaMinutes,
    messScore: worstMeal.score,
    worstMealName: worstMeal.mealName,
  };

  let ranked: ReturnType<typeof rankEscapeDeals> = [];
  let searchMode: "mock" | "live" = "mock";
  try {
    const found = await dependencies.searchDishes(
      `${worstMeal.mealName} budget meals`,
    );
    searchMode = found.mode;
    ranked = rankEscapeDeals(found.dishes, {
      ...rankingOptions,
      source: found.mode,
    });
  } catch (error) {
    warnings.push(dealsWarning(error));
  }

  const { deals, addedFixtures } = ensureThreeDeals(ranked, {
    ...rankingOptions,
    source: searchMode,
  });
  if (addedFixtures > 0 && !warnings.some((warning) => warning.kind === "deals")) {
    warnings.push({
      kind: "deals",
      code: "PARTIAL_RESULTS",
      message: `${addedFixtures} labeled demo ${addedFixtures === 1 ? "deal completes" : "deals complete"} the three-card escape board.`,
      retryable: false,
    });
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
    dealSource: summarizeDealSource(deals),
    warnings,
    cached: false,
  };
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
