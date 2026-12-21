import { sha256Hex } from "@/shared/lib/hash";
import { estimateMealItem } from "@/features/feature-3/lib/nutrition";
import {
  MEAL_EXTRACTION_PROMPT_VERSION,
  MEAL_PHOTO_SYSTEM_PROMPT,
  MEAL_TEXT_SYSTEM_PROMPT,
  mealPhotoUserPrompt,
  mealTextUserPrompt,
} from "@/features/feature-3/lib/prompts";
import {
  mealExtractionSchema,
  type MealExtraction,
} from "@/features/feature-3/lib/schemas";
import { nextMealSlot } from "@/features/feature-3/lib/dates";
import type { MealPreview } from "@/features/feature-3/lib/types";
import { NimError, textJson, visionJson } from "@/shared/nim/client";
import { Feature3Error } from "@/features/feature-3/server/errors";

function mapExtraction(
  extraction: MealExtraction,
  input: { source: "text" | "photo"; inputText: string | null; imageSha256: string | null },
): MealPreview {
  const items = extraction.items.map((item) =>
    estimateMealItem({
      name: item.name,
      quantityText: item.quantity_text,
      quantity: item.quantity,
      unit: item.unit,
      calories: item.calories ?? null,
      proteinG: item.protein_g ?? null,
      carbsG: item.carbs_g ?? null,
      fatG: item.fat_g ?? null,
      confidence: item.confidence ?? null,
    }),
  );
  const lowest = extraction.items.reduce(
    (min, item) =>
      item.confidence !== null && item.confidence !== undefined
        ? Math.min(min, item.confidence)
        : min,
    1,
  );
  const unknownOnly = items.every(
    (item) => item.name.toLowerCase() === "unknown" && item.calories === 0,
  );
  const lowConfidence =
    unknownOnly ||
    lowest < 0.6 ||
    items.some(
      (item) =>
        item.nutritionSource === "ai_estimate" &&
        item.calories === 0 &&
        item.proteinG === 0,
    );
  const notesParts: string[] = [];
  if (extraction.notes?.trim()) notesParts.push(extraction.notes.trim());
  const referenceMatches = items.filter(
    (item) => item.nutritionSource === "reference_estimate",
  ).length;
  if (referenceMatches > 0) {
    notesParts.push(
      `${referenceMatches} item${referenceMatches === 1 ? "" : "s"} matched a sourced composition reference; others are AI estimates.`,
    );
  }
  if (lowConfidence) {
    notesParts.push(
      "Low confidence: review and edit each item before saving.",
    );
  }
  return {
    source: input.source,
    mealSlot: extraction.meal_slot === "other"
      ? nextMealSlot()
      : extraction.meal_slot,
    inputText: input.inputText,
    imageSha256: input.imageSha256,
    items,
    notes: notesParts.join(" "),
    promptVersion: MEAL_EXTRACTION_PROMPT_VERSION,
    lowConfidence,
  };
}

export async function parseMealFromText(text: string): Promise<MealPreview> {
  const trimmed = text.trim();
  try {
    const result = await textJson({
      systemPrompt: MEAL_TEXT_SYSTEM_PROMPT,
      userPrompt: mealTextUserPrompt(trimmed),
      schema: mealExtractionSchema,
    });
    return mapExtraction(result.data, {
      source: "text",
      inputText: trimmed,
      imageSha256: null,
    });
  } catch (error) {
    if (error instanceof NimError) {
      throw new Feature3Error(
        "NIM_UNAVAILABLE",
        "Nutri couldn't analyze that meal right now. Your diary is unchanged; try again or enter it manually.",
      );
    }
    throw error;
  }
}

export async function parseMealFromPhoto(input: {
  imageDataUrl: string;
  note?: string;
}): Promise<MealPreview> {
  let imageSha256: string;
  try {
    const base64 = input.imageDataUrl.split(",")[1] ?? "";
    const bytes = Buffer.from(base64, "base64");
    imageSha256 = await sha256Hex(bytes);
  } catch {
    imageSha256 = await sha256Hex(input.imageDataUrl);
  }
  try {
    const result = await visionJson({
      imageDataUrl: input.imageDataUrl,
      systemPrompt: MEAL_PHOTO_SYSTEM_PROMPT,
      userPrompt: mealPhotoUserPrompt(input.note),
      schema: mealExtractionSchema,
    });
    return mapExtraction(result.data, {
      source: "photo",
      inputText: input.note?.trim() || null,
      imageSha256,
    });
  } catch (error) {
    if (error instanceof NimError) {
      throw new Feature3Error(
        "NIM_UNAVAILABLE",
        "Nutri couldn't analyze that photo right now. Your saved meals are unchanged; try again or log the meal another way.",
      );
    }
    throw error;
  }
}

export function buildManualPreview(note?: string): MealPreview {
  return {
    source: "manual",
    mealSlot: nextMealSlot(),
    inputText: note?.trim() || null,
    imageSha256: null,
    items: [
      {
        name: "",
        quantityText: "1 serving",
        quantity: 1,
        unit: "serving",
        calories: 0,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        compositionKey: null,
        nutritionSource: "user_entered",
        confidence: 1,
        pricePaise: 0,
      },
    ],
    notes: "Enter the item and nutrition values yourself.",
    promptVersion: MEAL_EXTRACTION_PROMPT_VERSION,
    lowConfidence: false,
  };
}


