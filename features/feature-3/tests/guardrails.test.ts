import { describe, expect, it } from "vitest";
import {
  allergenWarningFor,
  FOOD_ONLY_REPLY,
  isMedicalRequest,
  isNutritionInfoQuestion,
  isObviouslyOffTopic,
  sanitizeAssistantPlan,
} from "@/features/feature-3/lib/guardrails";
import { planRequiresMcp, toAssistantPlan } from "@/features/feature-3/lib/intent";
import {
  assistantPlanSchema,
  nutritionAnswerSchema,
} from "@/features/feature-3/lib/schemas";
import type { AssistantPlan } from "@/features/feature-3/lib/types";

function plan(overrides: Partial<AssistantPlan> = {}): AssistantPlan {
  return {
    intent: "recommend_food",
    services: ["food"],
    query: "dinner",
    constraints: {
      budgetPaise: null,
      diet: null,
      proteinGapG: null,
      mealSlot: null,
      useLocation: true,
      resultLimit: 3,
    },
    needsDiary: false,
    needsConfirmation: false,
    ...overrides,
  };
}

describe("food-only guardrails", () => {
  it("detects obviously off-topic requests and food requests", () => {
    expect(isObviouslyOffTopic("write code for my assignment")).toBe(true);
    expect(isObviouslyOffTopic("what is the cricket score")).toBe(true);
    expect(isObviouslyOffTopic("What should I eat for dinner?")).toBe(false);
    expect(isObviouslyOffTopic("healthy snacks under 150 rupees")).toBe(false);
  });

  it("routes medical requests to a limitation reply instead of food search", () => {
    expect(isMedicalRequest("diagnose my disease and prescribe medicine")).toBe(true);
    expect(isObviouslyOffTopic("diagnose my disease and prescribe medicine")).toBe(false);
  });

  it("off-topic plans carry no services, diary, or confirmation work", () => {
    const sanitized = sanitizeAssistantPlan(
      plan({
        intent: "off_topic",
        services: ["food", "instamart"],
        query: "dinner",
        needsDiary: true,
        needsConfirmation: true,
      }),
    );
    expect(sanitized.services).toEqual([]);
    expect(sanitized.query).toBe("");
    expect(sanitized.needsDiary).toBe(false);
    expect(sanitized.needsConfirmation).toBe(false);
    expect(planRequiresMcp(sanitized)).toBe(false);
  });

  it("never requires MCP for unsupported order/import or diary intents", () => {
    expect(
      planRequiresMcp(sanitizeAssistantPlan(plan({ intent: "order_action" }))),
    ).toBe(false);
    expect(
      planRequiresMcp(sanitizeAssistantPlan(plan({ intent: "import_orders" }))),
    ).toBe(false);
    expect(
      planRequiresMcp(sanitizeAssistantPlan(plan({ intent: "log_meal" }))),
    ).toBe(false);
    expect(
      planRequiresMcp(sanitizeAssistantPlan(plan({ intent: "weekly_report" }))),
    ).toBe(false);
  });

  it("requires MCP only for recommendation intents with allowed services", () => {
    expect(planRequiresMcp(plan())).toBe(true);
    expect(planRequiresMcp(plan({ services: [] }))).toBe(false);
    expect(planRequiresMcp(plan({ intent: "off_topic", services: [] }))).toBe(false);
  });

  it("validates strict AssistantPlan JSON and clamps result limits", () => {
    const valid = assistantPlanSchema.safeParse({
      intent: "recommend_food",
      services: ["food", "food"],
      query: "high protein dinner",
      constraints: {
        budgetPaise: 15000,
        diet: "vegetarian",
        proteinGapG: 20,
        mealSlot: "dinner",
        useLocation: true,
        resultLimit: 5,
      },
      needsDiary: true,
      needsConfirmation: false,
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      const converted = toAssistantPlan(valid.data);
      expect(converted.services).toEqual(["food"]);
      expect(converted.constraints.resultLimit).toBe(3);
    }
    const extraKey = assistantPlanSchema.safeParse({
      intent: "recommend_food",
      services: ["food"],
      query: "dinner",
      constraints: {},
      needsDiary: false,
      needsConfirmation: false,
      unexpected: true,
    });
    expect(extraKey.success).toBe(false);
  });

  it("always includes an allergen verification warning", () => {
    expect(allergenWarningFor("food")).toMatch(/verify with the restaurant/i);
    expect(allergenWarningFor("instamart")).toMatch(/packaging/i);
    expect(FOOD_ONLY_REPLY).toMatch(/only help with food/i);
  });

  it("recognizes nutrition info questions (including typos) without hijacking recommendations or progress", () => {
    expect(isNutritionInfoQuestion("how mush protein in one egg")).toBe(true);
    expect(isNutritionInfoQuestion("how many calories in 2 idlis?")).toBe(true);
    expect(isNutritionInfoQuestion("macros of paneer")).toBe(true);
    expect(isNutritionInfoQuestion("protein content in oats")).toBe(true);
    expect(isNutritionInfoQuestion("I want to know how much protein is in one egg")).toBe(true);

    expect(isNutritionInfoQuestion("high protein egg dishes under ₹150")).toBe(false);
    expect(isNutritionInfoQuestion("suggest egg options for dinner")).toBe(false);
    expect(isNutritionInfoQuestion("what should I eat for 30g protein")).toBe(false);
    expect(isNutritionInfoQuestion("how much protein do I have remaining today?")).toBe(false);
    expect(isNutritionInfoQuestion("how much protein have I logged today?")).toBe(false);
  });

  it("keeps nutrition_question plans free of MCP services and validates answer schema", () => {
    const sanitized = sanitizeAssistantPlan(
      plan({
        intent: "nutrition_question",
        services: ["food"],
        query: "egg",
        needsDiary: true,
        needsConfirmation: true,
      }),
    );
    expect(sanitized.services).toEqual([]);
    expect(sanitized.needsDiary).toBe(false);
    expect(sanitized.needsConfirmation).toBe(false);
    expect(planRequiresMcp(sanitized)).toBe(false);

    expect(
      assistantPlanSchema.safeParse({
        intent: "nutrition_question",
        services: [],
        query: "egg",
        constraints: {},
        needsDiary: false,
        needsConfirmation: false,
      }).success,
    ).toBe(true);
    expect(
      nutritionAnswerSchema.safeParse({
        answer: "One egg (~50 g) has roughly 6.5 g protein and 78 kcal.",
      }).success,
    ).toBe(true);
    expect(nutritionAnswerSchema.safeParse({ answer: "" }).success).toBe(false);
  });
});
