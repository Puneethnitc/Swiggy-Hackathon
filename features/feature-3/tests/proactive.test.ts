import { describe, expect, it } from "vitest";
import {
  applyNotificationPolicy,
  evaluateProactiveRules,
  istClock,
  isQuietHour,
  type ProactiveInput,
} from "@/features/feature-3/lib/proactive";

function input(overrides: Partial<ProactiveInput> = {}): ProactiveInput {
  return {
    nowIso: "2026-12-18T11:30:00.000Z", // 17:00 IST Friday
    profile: {
      notificationOptIn: true,
      quietHoursStart: 22,
      quietHoursEnd: 7,
      dailyCap: 3,
      dailyBudgetPaise: 15000,
      targetProteinG: 80,
      messAvailable: true,
    },
    today: {
      date: "2026-12-18",
      proteinG: 40,
      calories: 1200,
      spendPaise: 0,
      mealSlots: ["lunch"],
      messMeals: [],
    },
    weekly: {
      days: [
        { date: "2026-12-16", mealSlots: ["lunch", "dinner"] },
        { date: "2026-12-17", mealSlots: ["lunch", "dinner"] },
      ],
    },
    ...overrides,
  };
}

describe("proactive rules and notification policy", () => {
  it("computes IST date, hour, and Monday week start", () => {
    expect(istClock("2026-12-18T10:00:00.000Z")).toEqual({
      date: "2026-12-18",
      hour: 15,
      minute: 30,
      weekStart: "2026-12-14",
    });
  });

  it("handles overnight and same-day quiet hours", () => {
    expect(isQuietHour(23, 22, 7)).toBe(true);
    expect(isQuietHour(6, 22, 7)).toBe(true);
    expect(isQuietHour(7, 22, 7)).toBe(false);
    expect(isQuietHour(14, 13, 15)).toBe(true);
    expect(isQuietHour(15, 13, 15)).toBe(false);
    expect(isQuietHour(10, 10, 10)).toBe(false);
  });

  it("generates protein-gap and budget rules when conditions hold", () => {
    const candidates = evaluateProactiveRules(
      input({
        nowIso: "2026-12-18T13:00:00.000Z", // 18:30 IST Friday
        today: {
          date: "2026-12-18",
          proteinG: 40,
          calories: 1200,
          spendPaise: 14000,
          mealSlots: ["lunch"],
          messMeals: [],
        },
      }),
    );
    const kinds = candidates.map((candidate) => candidate.kind);
    expect(kinds).toContain("protein_gap");
    expect(kinds).toContain("budget_near_limit");
    expect(candidates.find((c) => c.kind === "protein_gap")?.dedupeKey).toBe(
      "protein-gap:2026-12-18:dinner",
    );
  });

  it("detects skipped meals, mess low protein, and repeated skipped breakfast", () => {
    const skipped = evaluateProactiveRules(
      input({
        nowIso: "2026-12-18T06:00:00.000Z", // 11:30 IST
        today: {
          date: "2026-12-18",
          proteinG: 0,
          calories: 0,
          spendPaise: 0,
          mealSlots: [],
          messMeals: [],
        },
      }),
    );
    expect(skipped.some((c) => c.dedupeKey === "skipped-meal:2026-12-18:breakfast")).toBe(true);

    const mess = evaluateProactiveRules(
      input({
        today: {
          date: "2026-12-18",
          proteinG: 40,
          calories: 1200,
          spendPaise: 0,
          mealSlots: ["lunch"],
          messMeals: [{ id: "m1", name: "Rice and dal", proteinG: 8 }],
        },
      }),
    );
    expect(mess.some((c) => c.kind === "low_protein_mess_meal")).toBe(true);

    const breakfast = evaluateProactiveRules(
      input({
        weekly: {
          days: [
            { date: "2026-12-14", mealSlots: ["lunch"] },
            { date: "2026-12-15", mealSlots: ["lunch"] },
            { date: "2026-12-16", mealSlots: ["lunch"] },
          ],
        },
      }),
    );
    expect(breakfast.some((c) => c.kind === "breakfast_habit")).toBe(true);
    expect(breakfast.find((c) => c.kind === "breakfast_habit")?.dedupeKey).toBe(
      "breakfast-skipping:2026-12-14",
    );
  });

  it("deduplicates existing and repeated candidates and enforces cap", () => {
    const candidates = evaluateProactiveRules(
      input({
        today: {
          date: "2026-12-18",
          proteinG: 40,
          calories: 1200,
          spendPaise: 15000,
          mealSlots: ["lunch"],
          messMeals: [{ id: "m1", name: "Mess", proteinG: 5 }],
        },
      }),
    );
    const duplicate = applyNotificationPolicy([...candidates, ...candidates], {
      profile: input().profile,
      nowIso: "2026-12-18T11:30:00.000Z",
      existingDedupeKeys: ["budget-exhausted:2026-12-18"],
      deliveredTodayCount: 0,
    });
    const keys = duplicate.map((item) => item.dedupeKey);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).not.toContain("budget-exhausted:2026-12-18");

    const capped = applyNotificationPolicy(candidates, {
      profile: { ...input().profile, dailyCap: 1 },
      nowIso: "2026-12-18T11:30:00.000Z",
      existingDedupeKeys: [],
      deliveredTodayCount: 0,
    });
    expect(capped).toHaveLength(1);

    const alreadyAtCap = applyNotificationPolicy(candidates, {
      profile: input().profile,
      nowIso: "2026-12-18T11:30:00.000Z",
      existingDedupeKeys: [],
      deliveredTodayCount: input().profile.dailyCap,
    });
    expect(alreadyAtCap).toEqual([]);
  });

  it("suppresses notifications when opted out or inside quiet hours", () => {
    const candidates = evaluateProactiveRules(input());
    expect(candidates.length).toBeGreaterThan(0);

    expect(
      applyNotificationPolicy(candidates, {
        profile: { ...input().profile, notificationOptIn: false },
        nowIso: "2026-12-18T11:30:00.000Z",
        existingDedupeKeys: [],
        deliveredTodayCount: 0,
      }),
    ).toEqual([]);

    expect(
      applyNotificationPolicy(candidates, {
        profile: input().profile,
        nowIso: "2026-12-18T18:00:00.000Z", // 23:30 IST, quiet
        existingDedupeKeys: [],
        deliveredTodayCount: 0,
      }),
    ).toEqual([]);
  });

  it("only surfaces fresh, authorized live offers", () => {
    const offer = {
      externalId: "offer-1",
      vertical: "food" as const,
      offer: "20% off up to ₹100",
      fetchedAt: "2026-12-18T11:25:00.000Z",
      authorized: true,
    };
    const fresh = evaluateProactiveRules(input({ freshLiveOffer: offer }));
    expect(fresh.some((c) => c.kind === "live_offer")).toBe(true);

    const stale = evaluateProactiveRules(
      input({
        freshLiveOffer: { ...offer, fetchedAt: "2026-12-18T11:00:00.000Z" },
      }),
    );
    expect(stale.some((c) => c.kind === "live_offer")).toBe(false);

    const unauthorized = evaluateProactiveRules(
      input({ freshLiveOffer: { ...offer, authorized: false } }),
    );
    expect(unauthorized.some((c) => c.kind === "live_offer")).toBe(false);
  });
});
