import { describe, expect, it } from "vitest";
import { profileInputSchema } from "@/features/feature-3/lib/schemas";

function validInput() {
  return {
    age: 20,
    heightCm: 170,
    weightKg: 60,
    sex: "male" as const,
    diet: "vegetarian" as const,
    allergies: [],
    restrictions: [],
    goal: "maintain" as const,
    activityLevel: "moderate" as const,
    messAvailable: true,
    dailyBudgetPaise: 15000,
    monthlyBudgetPaise: 450000,
    healthDataConsent: true,
    notificationOptIn: false,
    orderHistoryImportOptIn: false,
    photoStorageOptIn: false,
    quietHoursStart: 22,
    quietHoursEnd: 7,
    dailyNotificationCap: 3,
    overrideCalories: null,
    overrideProteinG: null,
  };
}

describe("profile input validation", () => {
  it("accepts a complete consenting profile with budgets", () => {
    expect(profileInputSchema.safeParse(validInput()).success).toBe(true);
  });

  it("requires explicit health-data consent", () => {
    const result = profileInputSchema.safeParse({
      ...validInput(),
      healthDataConsent: false,
    });
    expect(result.success).toBe(false);
  });

  it("rejects order-history import and daily budgets above monthly", () => {
    expect(
      profileInputSchema.safeParse({
        ...validInput(),
        orderHistoryImportOptIn: true,
      }).success,
    ).toBe(false);
    expect(
      profileInputSchema.safeParse({
        ...validInput(),
        dailyBudgetPaise: 500000,
        monthlyBudgetPaise: 450000,
      }).success,
    ).toBe(false);
  });
});
