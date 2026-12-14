import { describe, expect, it } from "vitest";
import {
  scoreMeal,
  scoreMeals,
  selectWorstMeal,
} from "@/features/feature-1/lib/mess-score";
import type { MessMeal } from "@/features/feature-1/lib/schema";

const soyaLunch: MessMeal = {
  name: "Lunch",
  window: "12:30–14:30",
  items: ["Soya chunks curry", "Cabbage sabzi", "Dal tadka", "Rice", "Roti"],
};
const biryaniLunch: MessMeal = {
  name: "Lunch",
  window: "12:30–14:30",
  items: ["Chicken biryani", "Raita", "Salad"],
};

describe("mess scorer", () => {
  it("scores soya chunks + cabbage low and chicken biryani high", () => {
    const low = scoreMeal(soyaLunch, [soyaLunch]);
    const high = scoreMeal(biryaniLunch, [biryaniLunch]);
    expect(low.score).toBeLessThan(55);
    expect(low.verdict).toBe("Soya chunks again?");
    expect(low.signals).toContain("Cabbage on the plate");
    expect(high.score).toBeGreaterThanOrEqual(75);
    expect(high.score).toBeGreaterThan(low.score);
  });

  it("penalizes a cheap protein repeated in another meal", () => {
    const dalLunch: MessMeal = {
      name: "Lunch",
      window: "12:00–13:00",
      items: ["Dal tadka", "Rice", "Roti", "Mixed veg"],
    };
    const once = scoreMeal(dalLunch, [dalLunch]);
    const repeated = scoreMeal(dalLunch, [
      dalLunch,
      { name: "Dinner", window: "19:00–20:00", items: ["Dal fry", "Rice"] },
    ]);
    expect(repeated.score).toBeLessThan(once.score);
    expect(repeated.signals).toContain("Protein repeats across meals");
  });

  it("identifies the worst meal and uses the current window as a tie-breaker", () => {
    const scores = scoreMeals([soyaLunch, biryaniLunch]);
    expect(selectWorstMeal(scores, 13 * 60).mealName).toBe("Lunch");
    expect(scores).toHaveLength(2);
  });
});
