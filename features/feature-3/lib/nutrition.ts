import {
  FOOD_COMPOSITION,
  FOOD_COMPOSITION_VERSION,
  type CompositionEntry,
} from "@/features/feature-3/data/food-composition";
import type {
  EstimationQuality,
  MealItem,
  NutritionSource,
  NutritionValues,
} from "@/features/feature-3/lib/types";

const UNIT_ALIASES: Record<string, string> = {
  pieces: "piece",
  pcs: "piece",
  pc: "piece",
  bowl: "bowl",
  bowls: "bowl",
  katori: "bowl",
  cups: "cup",
  cup: "cup",
  glasses: "glass",
  glass: "glass",
  plates: "plate",
  plate: "plate",
  slices: "slice",
  slice: "slice",
  servings: "serving",
  serving: "serving",
  grams: "g",
  gram: "g",
  gm: "g",
  gms: "g",
  g: "g",
  ml: "ml",
  millilitre: "ml",
  milliliter: "ml",
  tablespoons: "tbsp",
  tablespoon: "tbsp",
  tbsp: "tbsp",
};

export function normalizeUnit(unit: string): string {
  const lower = unit.trim().toLowerCase();
  return UNIT_ALIASES[lower] ?? lower;
}

function words(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function aliasMatches(alias: string, haystack: string, tokens: string[]): boolean {
  const aliasLower = alias.toLowerCase();
  if (aliasLower.includes(" ")) {
    return new RegExp(`\\b${aliasLower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(
      haystack,
    );
  }
  if (tokens.includes(aliasLower)) return true;
  // tolerate simple plurals without over-matching substring names
  return tokens.includes(aliasLower + "s") || tokens.includes(aliasLower + "es");
}

export function lookupComposition(name: string): CompositionEntry | null {
  const lower = name.toLowerCase().trim();
  if (!lower) return null;
  const tokens = words(lower);
  let best: { entry: CompositionEntry; aliasLength: number } | null = null;
  for (const entry of FOOD_COMPOSITION) {
    for (const alias of entry.aliases) {
      if (aliasMatches(alias, lower, tokens)) {
        if (!best || alias.length > best.aliasLength) {
          best = { entry, aliasLength: alias.length };
        }
      }
    }
  }
  return best?.entry ?? null;
}

function parseAmountFromText(text: string): { grams: number | null } {
  const match = text
    .toLowerCase()
    .match(/(\d+(?:\.\d+)?)\s*(g|gm|gms|gram|grams|ml|millilitre|milliliter)\b/);
  if (!match) return { grams: null };
  const amount = Number.parseFloat(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return { grams: null };
  return { grams: amount };
}

export function portionGramsFor(
  entry: CompositionEntry,
  quantity: number,
  unit: string,
  quantityText: string,
): { grams: number; unitUsed: string } {
  const normalized = normalizeUnit(unit);
  if (normalized === "g" || normalized === "ml") {
    return { grams: quantity, unitUsed: normalized };
  }
  const fromText = parseAmountFromText(quantityText);
  if (fromText.grams !== null && (normalized === "" || normalized === "serving")) {
    return { grams: fromText.grams, unitUsed: "g" };
  }
  const unitGrams = entry.units[normalized];
  if (unitGrams !== undefined) {
    return { grams: quantity * unitGrams, unitUsed: normalized };
  }
  const defaultUnit = normalizeUnit(entry.defaultUnit);
  return {
    grams: quantity * (entry.units[defaultUnit] ?? 100),
    unitUsed: entry.defaultUnit,
  };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function evaluateComposition(
  entry: CompositionEntry,
  grams: number,
): NutritionValues {
  const factor = grams / 100;
  return {
    calories: Math.round(entry.per100.calories * factor),
    proteinG: round1(entry.per100.proteinG * factor),
    carbsG: round1(entry.per100.carbsG * factor),
    fatG: round1(entry.per100.fatG * factor),
  };
}

export interface ExtractedMealItem {
  name: string;
  quantityText: string;
  quantity: number;
  unit: string;
  calories?: number | null;
  proteinG?: number | null;
  carbsG?: number | null;
  fatG?: number | null;
  confidence?: number | null;
  pricePaise?: number;
}

export function estimateMealItem(input: ExtractedMealItem): MealItem {
  const quantity = input.quantity > 0 ? input.quantity : 1;
  const unit = input.unit.trim() || "serving";
  const entry = lookupComposition(input.name);
  if (entry) {
    const { grams, unitUsed } = portionGramsFor(
      entry,
      quantity,
      unit,
      input.quantityText,
    );
    const values = evaluateComposition(entry, grams);
    return {
      name: input.name.trim(),
      quantityText: input.quantityText.trim() || `${quantity} ${unitUsed}`,
      quantity,
      unit: unitUsed,
      compositionKey: entry.key,
      nutritionSource: "reference_estimate",
      confidence: input.confidence ?? null,
      pricePaise: input.pricePaise ?? 0,
      ...values,
    };
  }

  return {
    name: input.name.trim(),
    quantityText: input.quantityText.trim() || `${quantity} ${unit}`,
    quantity,
    unit,
    compositionKey: null,
    nutritionSource: "ai_estimate",
    confidence: input.confidence ?? null,
    pricePaise: input.pricePaise ?? 0,
    calories: Math.max(0, Math.round(input.calories ?? 0)),
    proteinG: round1(Math.max(0, input.proteinG ?? 0)),
    carbsG: round1(Math.max(0, input.carbsG ?? 0)),
    fatG: round1(Math.max(0, input.fatG ?? 0)),
  };
}

export function evaluateReferenceByName(
  name: string,
  quantity = 1,
  unit = "serving",
  quantityText = "",
): { values: NutritionValues; source: NutritionSource; compositionKey: string; unitUsed: string; grams: number } | null {
  const entry = lookupComposition(name);
  if (!entry) return null;
  const { grams, unitUsed } = portionGramsFor(entry, quantity, unit, quantityText);
  return {
    values: evaluateComposition(entry, grams),
    source: "reference_estimate",
    compositionKey: entry.key,
    unitUsed,
    grams,
  };
}

export function sumNutrition(items: NutritionValues[]): NutritionValues {
  return items.reduce<NutritionValues>(
    (totals, item) => ({
      calories: Math.round(totals.calories + item.calories),
      proteinG: round1(totals.proteinG + item.proteinG),
      carbsG: round1(totals.carbsG + item.carbsG),
      fatG: round1(totals.fatG + item.fatG),
    }),
    { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  );
}

export function estimationQualityFor(items: MealItem[]): EstimationQuality {
  if (items.length === 0) return "low";
  const lowConfidence = items.some(
    (item) => item.confidence !== null && item.confidence < 0.6,
  );
  if (lowConfidence) return "low";
  const allReferenceOrUser = items.every(
    (item) =>
      item.nutritionSource === "reference_estimate" ||
      item.nutritionSource === "user_entered" ||
      item.nutritionSource === "label_data",
  );
  return allReferenceOrUser ? "high" : "medium";
}

export function nutritionSourceLabel(source: string): string {
  switch (source) {
    case "reference_estimate":
      return "Reference estimate";
    case "ai_estimate":
      return "AI estimate";
    case "label_data":
      return "Label data";
    case "user_entered":
      return "User entered";
    default:
      return "Estimate unavailable";
  }
}

export { FOOD_COMPOSITION_VERSION };
