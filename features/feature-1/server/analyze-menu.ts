"use server";

import { getCampusProfile } from "@/shared/auth/profile";
import { clientEnv, getMcpConfig } from "@/shared/config/env";
import { sha256Hex } from "@/shared/lib/hash";
import { searchRestaurants } from "@/shared/mcp/tools/food";
import { visionJson } from "@/shared/nim/client";
import { analyzeWithCache } from "@/features/feature-1/lib/analysis";
import {
  MAX_DATA_URL_LENGTH,
  MAX_IMAGE_BYTES,
  SCAN_CACHE_LIMIT,
} from "@/features/feature-1/lib/constants";
import { MENU_SYSTEM_PROMPT, MENU_USER_PROMPT } from "@/features/feature-1/lib/prompts";
import { ScanCache } from "@/features/feature-1/lib/scan-cache";
import {
  analyzeMenuInputSchema,
  messMenuSchema,
  scanResultSchema,
  type AnalyzeMenuInput,
  type AnalyzeMenuResponse,
  type ScanResult,
} from "@/features/feature-1/lib/schema";

const scanCache = new ScanCache<ScanResult>(SCAN_CACHE_LIMIT);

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
    const result = await analyzeWithCache(
      { ...input, cacheKey: `${owner}:${input.imageHash}` },
      scanCache,
      {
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
          const found = await searchRestaurants({ query });
          return { dishes: found.dishes, mode: getMcpConfig().mode };
        },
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
