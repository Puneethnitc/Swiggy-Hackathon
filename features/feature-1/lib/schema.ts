import { z } from "zod";
import { SCAN_RESULT_VERSION } from "@/features/feature-1/lib/constants";

export const messMealSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    window: z.string().trim().min(3).max(40),
    items: z.array(z.string().trim().min(1).max(100)).min(1).max(20),
  })
  .strict();

export const messMenuSchema = z
  .object({
    messName: z.string().trim().min(1).max(120),
    day: z.string().trim().min(1).max(30),
    meals: z.array(messMealSchema).min(1).max(6),
    confidence: z.number().min(0).max(1),
  })
  .strict();

export const mealScoreSchema = z
  .object({
    mealName: z.string(),
    window: z.string(),
    score: z.number().int().min(0).max(100),
    verdict: z.string(),
    signals: z.array(z.string()),
  })
  .strict();

export const escapeDealSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    restaurantId: z.string().min(1),
    restaurantName: z.string().min(1),
    pricePaise: z.number().int().nonnegative(),
    etaMinutes: z.number().positive(),
    rating: z.number().min(0).max(5).nullable(),
    isVeg: z.boolean().optional(),
    isBestseller: z.boolean(),
    whyNow: z.string().min(1),
    source: z.enum(["mock", "live", "fixture"]),
  })
  .strict();

export const scanWarningSchema = z
  .object({
    kind: z.enum(["menu", "deals"]),
    code: z.string(),
    message: z.string(),
    retryable: z.boolean(),
  })
  .strict();

export const scanResultSchema = z
  .object({
    version: z.literal(SCAN_RESULT_VERSION),
    imageHash: z.string().regex(/^[a-f0-9]{64}$/),
    scannedAt: z.string().datetime(),
    menu: messMenuSchema,
    menuSource: z.enum(["mock", "live", "fixture"]),
    mealScores: z.array(mealScoreSchema).min(1),
    worstMeal: mealScoreSchema,
    deals: z.array(escapeDealSchema).max(3),
    dealSource: z.enum(["mock", "live", "fixture", "mixed"]),
    warnings: z.array(scanWarningSchema),
    cached: z.boolean(),
  })
  .strict();

export const storedScanResultSchema = z
  .object({
    ...scanResultSchema.shape,
    version: z.union([z.literal(1), z.literal(SCAN_RESULT_VERSION)]),
  })
  .strict();

export const analyzeMenuInputSchema = z
  .object({
    imageDataUrl: z.string(),
    imageHash: z.string().regex(/^[a-f0-9]{64}$/),
    localMinutes: z.number().int().min(0).max(1439).optional(),
    forceRefresh: z.boolean().optional(),
  })
  .strict();

export type MessMeal = z.infer<typeof messMealSchema>;
export type MessMenu = z.infer<typeof messMenuSchema>;
export type MealScore = z.infer<typeof mealScoreSchema>;
export type EscapeDeal = z.infer<typeof escapeDealSchema>;
export type ScanWarning = z.infer<typeof scanWarningSchema>;
export type ScanResult = z.infer<typeof scanResultSchema>;
export type StoredScanResult = z.infer<typeof storedScanResultSchema>;
export type AnalyzeMenuInput = z.infer<typeof analyzeMenuInputSchema>;

export type AnalyzeMenuResponse =
  | { ok: true; result: ScanResult }
  | {
      ok: false;
      error: { code: string; message: string; retryable: boolean };
    };
