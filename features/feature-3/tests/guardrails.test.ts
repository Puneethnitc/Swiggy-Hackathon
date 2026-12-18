import { describe, expect, it } from "vitest";
import {
  allergenWarningFor,
  FOOD_ONLY_REPLY,
  isMedicalRequest,
  isObviouslyOffTopic,
  sanitizeAssistantPlan,
} from "@/features/feature-3/lib/guardrails";
import { planRequiresMcp, toAssistantPlan } from "@/features/feature-3/lib/intent";
import { assistantPlanSchema } from "@/features/feature-3/lib/schemas";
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
});
