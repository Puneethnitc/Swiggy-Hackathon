import { describe, expect, it } from "vitest";
import {
  estimateMealItem,
  estimationQualityFor,
  evaluateComposition,
  lookupComposition,
  normalizeUnit,
  portionGramsFor,
  sumNutrition,
} from "@/features/feature-3/lib/nutrition";

describe("nutrition arithmetic and composition lookup", () => {
  it("matches aliases and avoids unknown names", () => {
    expect(lookupComposition("2 idlis")?.key).toBe("idli");
    expect(lookupComposition("paneer butter masala")?.key).toBe("paneer");
    expect(lookupComposition("mystery space food")).toBeNull();
  });

  it("computes per-100g arithmetic deterministically", () => {
    const idli = lookupComposition("idli");
    expect(idli).not.toBeNull();
    const values = evaluateComposition(idli!, 80);
    expect(values).toEqual({
      calories: 104,
      proteinG: 2.8,
      carbsG: 20.8,
      fatG: 0.4,
    });
  });

  it("converts portion units and explicit gram text", () => {
    const idli = lookupComposition("idli")!;
    expect(portionGramsFor(idli, 2, "pieces", "2 pieces")).toEqual({
      grams: 80,
      unitUsed: "piece",
    });
    const paneer = lookupComposition("paneer")!;
    expect(portionGramsFor(paneer, 1, "serving", "150 g")).toEqual({
      grams: 150,
      unitUsed: "g",
    });
    expect(normalizeUnit("Bowls")).toBe("bowl");
  });

  it("builds a reference-based item for known foods", () => {
    const item = estimateMealItem({
      name: "Idli",
      quantityText: "2 pieces",
      quantity: 2,
      unit: "piece",
      calories: 999,
      confidence: 0.92,
    });
    expect(item.nutritionSource).toBe("reference_estimate");
    expect(item.compositionKey).toBe("idli");
    expect(item.calories).toBe(104);
    expect(item.proteinG).toBe(2.8);
    expect(item.confidence).toBe(0.92);
  });

  it("keeps NIM estimates when no reference matches", () => {
    const item = estimateMealItem({
      name: "Hostel special thali",
      quantityText: "1 plate",
      quantity: 1,
      unit: "plate",
      calories: 620,
      proteinG: 18.5,
      carbsG: 85,
      fatG: 21,
      confidence: 0.6,
    });
    expect(item.nutritionSource).toBe("ai_estimate");
    expect(item.compositionKey).toBeNull();
    expect(item).toMatchObject({
      calories: 620,
      proteinG: 18.5,
      carbsG: 85,
      fatG: 21,
    });
  });

  it("sums macros and classifies low confidence estimates", () => {
    const items = [
      estimateMealItem({
        name: "idli",
        quantityText: "2 pieces",
        quantity: 2,
        unit: "piece",
        confidence: 0.95,
      }),
      estimateMealItem({
        name: "milk",
        quantityText: "1 glass",
        quantity: 1,
        unit: "glass",
        confidence: 0.9,
      }),
      estimateMealItem({
        name: "unclear side",
        quantityText: "1 bowl",
        quantity: 1,
        unit: "bowl",
        calories: 100,
        confidence: 0.4,
      }),
    ];
    const totals = sumNutrition(items);
    expect(totals.calories).toBe(104 + 155 + 100);
    expect(totals.proteinG).toBeCloseTo(2.8 + 8 + 0, 1);
    expect(estimationQualityFor(items)).toBe("low");
    expect(estimationQualityFor(items.slice(0, 2))).toBe("high");
  });
});
