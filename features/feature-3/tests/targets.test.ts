import { describe, expect, it } from "vitest";
import { calculateTargets } from "@/features/feature-3/lib/targets";

describe("calculateTargets", () => {
  it("computes deterministic estimated targets for complete adult data", () => {
    const targets = calculateTargets({
      age: 20,
      heightCm: 170,
      weightKg: 60,
      sex: "male",
      goal: "maintain",
      activityLevel: "moderate",
      overrideCalories: null,
      overrideProteinG: null,
    });
    expect(targets).toMatchObject({
      calories: 2430,
      proteinG: 60,
      fatG: 67.5,
      carbsG: 395.6,
      source: "estimated",
      missingInfo: [],
    });
  });

  it("uses a conservative deficit with a floor for fat loss", () => {
    const targets = calculateTargets({
      age: 25,
      heightCm: 160,
      weightKg: 55,
      sex: "female",
      goal: "lose_fat",
      activityLevel: "sedentary",
      overrideCalories: null,
      overrideProteinG: null,
    });
    expect(targets.calories).toBe(1370);
    expect(targets.proteinG).toBe(75);
    expect(targets.notes.join(" ")).toMatch(/conservative fat-loss/i);
  });

  it("falls back to generic student targets for under-18 users", () => {
    const targets = calculateTargets({
      age: 16,
      heightCm: 165,
      weightKg: 55,
      sex: "female",
      goal: "lose_fat",
      activityLevel: "active",
      overrideCalories: null,
      overrideProteinG: null,
    });
    expect(targets).toMatchObject({
      calories: 2000,
      proteinG: 60,
      carbsG: 260,
      fatG: 55,
      source: "estimated",
    });
    expect(targets.notes.join(" ")).toMatch(/under 18/i);
  });

  it("labels missing body data and uses generic targets", () => {
    const targets = calculateTargets({
      age: 19,
      heightCm: null,
      weightKg: 60,
      sex: "male",
      goal: "gain_muscle",
      activityLevel: "moderate",
      overrideCalories: null,
      overrideProteinG: null,
    });
    expect(targets.calories).toBe(2000);
    expect(targets.missingInfo).toEqual(["height"]);
    expect(targets.notes.join(" ")).toMatch(/generic student target/i);
  });

  it("honors manual overrides and keeps macro arithmetic consistent", () => {
    const targets = calculateTargets({
      age: 20,
      heightCm: 170,
      weightKg: 60,
      sex: "male",
      goal: "maintain",
      activityLevel: "moderate",
      overrideCalories: 1800,
      overrideProteinG: 90,
    });
    expect(targets.source).toBe("user_override");
    expect(targets.calories).toBe(1800);
    expect(targets.proteinG).toBe(90);
    expect(targets.fatG).toBe(50);
    expect(targets.carbsG).toBe(247.5);
  });
});
