import type { MealSlot } from "@/features/feature-3/lib/types";

export interface ProactiveProfile {
  notificationOptIn: boolean;
  quietHoursStart: number;
  quietHoursEnd: number;
  dailyCap: number;
  dailyBudgetPaise: number;
  targetProteinG: number;
  messAvailable: boolean;
}

export interface ProactiveToday {
  date: string;
  proteinG: number;
  calories: number;
  spendPaise: number;
  mealSlots: MealSlot[];
  messMeals: Array<{ id: string; name: string; proteinG: number }>;
}

export interface ProactiveWeekly {
  days: Array<{ date: string; mealSlots: MealSlot[] }>;
}

/**
 * Future work only: proactive live-offer notifications are not enabled in this
 * version. `server/notifications.ts` does not supply a fresh live offer.
 */
export interface FreshLiveOffer {
  externalId: string;
  vertical: "food" | "instamart" | "dineout";
  offer: string;
  fetchedAt: string;
  authorized: boolean;
}

export interface ProactiveInput {
  nowIso: string;
  profile: ProactiveProfile;
  today: ProactiveToday;
  weekly: ProactiveWeekly;
  freshLiveOffer?: FreshLiveOffer | null;
}

export interface NotificationRuleResult {
  dedupeKey: string;
  kind: string;
  title: string;
  body: string;
  payload: Record<string, string | number | boolean | null>;
}

export interface IstClock {
  date: string;
  hour: number;
  minute: number;
  weekStart: string;
}

export function istClock(iso: string): IstClock {
  const date = new Date(iso);
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(
    formatter
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const dateKey = `${parts.year}-${parts.month}-${parts.day}`;
  const hour = Number(parts.hour);
  const minute = Number(parts.minute);

  // Compute Monday of the IST week from the IST calendar date.
  const utcMidnight = Date.UTC(year, month - 1, day);
  const weekday = new Date(utcMidnight).getUTCDay(); // 0 Sun .. 6 Sat
  const offset = weekday === 0 ? 6 : weekday - 1;
  const monday = new Date(utcMidnight - offset * 86_400_000);
  const weekStart = `${monday.getUTCFullYear()}-${String(
    monday.getUTCMonth() + 1,
  ).padStart(2, "0")}-${String(monday.getUTCDate()).padStart(2, "0")}`;

  return { date: dateKey, hour, minute, weekStart };
}

export function isQuietHour(
  hour: number,
  start: number,
  end: number,
): boolean {
  if (start === end) return false;
  if (start > end) return hour >= start || hour < end;
  return hour >= start && hour < end;
}

function roundPaise(paise: number): string {
  return `₹${(paise / 100).toFixed(paise % 100 === 0 ? 0 : 2)}`;
}

/**
 * Pure proactive rules. Server code persists only returned candidates after
 * opt-in, quiet-hour, daily-cap and dedupe filtering.
 */
export function evaluateProactiveRules(
  input: ProactiveInput,
): NotificationRuleResult[] {
  const clock = istClock(input.nowIso);
  const results: NotificationRuleResult[] = [];
  const slots = new Set(input.today.mealSlots);

  const remainingProtein = Math.max(
    0,
    input.profile.targetProteinG - input.today.proteinG,
  );
  if (clock.hour >= 16 && clock.hour < 22 && remainingProtein >= 20) {
    const window = clock.hour < 18 ? "snack" : "dinner";
    results.push({
      dedupeKey: `protein-gap:${clock.date}:${window}`,
      kind: "protein_gap",
      title: "Protein gap today",
      body: `You have about ${Math.round(remainingProtein)} g protein left against your estimated target. A protein-rich ${window} can help if it fits your day.`,
      payload: { remainingProteinG: Math.round(remainingProtein) },
    });
  }

  // Only surface the latest due meal window so notifications stay focused.
  const dueSlot: MealSlot | null =
    clock.hour > 21 || (clock.hour === 21 && clock.minute >= 30)
      ? "dinner"
      : clock.hour >= 15
        ? "lunch"
        : clock.hour >= 10
          ? "breakfast"
          : null;
  if (dueSlot && !slots.has(dueSlot)) {
    results.push({
      dedupeKey: `skipped-meal:${clock.date}:${dueSlot}`,
      kind: "skipped_meal",
      title: `${dueSlot[0].toUpperCase()}${dueSlot.slice(1)} not logged`,
      body: `No ${dueSlot} is logged today. Log it to keep your daily nutrition estimate accurate.`,
      payload: { slot: dueSlot },
    });
  }

  if (input.profile.dailyBudgetPaise > 0) {
    const budget = input.profile.dailyBudgetPaise;
    const spend = input.today.spendPaise;
    if (spend >= budget) {
      results.push({
        dedupeKey: `budget-exhausted:${clock.date}`,
        kind: "budget_exhausted",
        title: "Daily food budget reached",
        body: `Today's logged food spend is ${roundPaise(spend)}, at or above your ${roundPaise(budget)} daily budget.`,
        payload: { spendPaise: spend, budgetPaise: budget },
      });
    } else if (spend > 0 && spend * 10 >= budget * 9) {
      results.push({
        dedupeKey: `budget-near-limit:${clock.date}`,
        kind: "budget_near_limit",
        title: "Daily budget nearly used",
        body: `You have ${roundPaise(budget - spend)} left of today's ${roundPaise(budget)} food budget.`,
        payload: { remainingBudgetPaise: budget - spend, budgetPaise: budget },
      });
    }
  }

  for (const meal of input.today.messMeals) {
    const threshold = Math.max(10, input.profile.targetProteinG * 0.2);
    if (meal.proteinG < threshold) {
      results.push({
        dedupeKey: `mess-low-protein:${clock.date}:${meal.id}`,
        kind: "low_protein_mess_meal",
        title: "Mess meal looks low in protein",
        body: `"${meal.name}" was logged as a mess/hostel meal with about ${Math.round(meal.proteinG)} g protein. Consider adding a protein side if available.`,
        payload: { mealId: meal.id, proteinG: meal.proteinG },
      });
    }
  }

  const loggedDays = input.weekly.days.filter(
    (day) => day.date < clock.date && day.mealSlots.length > 0,
  );
  const skippedBreakfastDays = loggedDays.filter(
    (day) => !day.mealSlots.includes("breakfast"),
  );
  if (loggedDays.length >= 3 && skippedBreakfastDays.length >= 3) {
    results.push({
      dedupeKey: `breakfast-skipping:${clock.weekStart}`,
      kind: "breakfast_habit",
      title: "Breakfast skipped often",
      body: `Breakfast was not logged on ${skippedBreakfastDays.length} of your last ${loggedDays.length} logged days. A simple breakfast could help steady your day.`,
      payload: {
        skippedBreakfastDays: skippedBreakfastDays.length,
        loggedDays: loggedDays.length,
      },
    });
  }

  const offer = input.freshLiveOffer;
  if (offer && offer.authorized && offer.offer.trim()) {
    const ageMs = Date.parse(input.nowIso) - Date.parse(offer.fetchedAt);
    if (Number.isFinite(ageMs) && ageMs >= 0 && ageMs <= 15 * 60 * 1000) {
      results.push({
        dedupeKey: `live-offer:${clock.date}:${offer.externalId}`,
        kind: "live_offer",
        title: `Current ${offer.vertical} offer`,
        body: `Live Swiggy result just now: ${offer.offer}`,
        payload: {
          externalId: offer.externalId,
          vertical: offer.vertical,
          fetchedAt: offer.fetchedAt,
        },
      });
    }
  }

  return results;
}

export function applyNotificationPolicy(
  candidates: NotificationRuleResult[],
  options: {
    profile: ProactiveProfile;
    nowIso: string;
    existingDedupeKeys: Iterable<string>;
    deliveredTodayCount: number;
  },
): NotificationRuleResult[] {
  if (!options.profile.notificationOptIn) return [];
  const clock = istClock(options.nowIso);
  if (
    isQuietHour(
      clock.hour,
      options.profile.quietHoursStart,
      options.profile.quietHoursEnd,
    )
  ) {
    return [];
  }
  const remainingCap = Math.max(
    0,
    options.profile.dailyCap - options.deliveredTodayCount,
  );
  if (remainingCap === 0) return [];

  const existing = new Set(options.existingDedupeKeys);
  const seen = new Set<string>();
  const allowed: NotificationRuleResult[] = [];
  for (const candidate of candidates) {
    if (existing.has(candidate.dedupeKey)) continue;
    if (seen.has(candidate.dedupeKey)) continue;
    seen.add(candidate.dedupeKey);
    allowed.push(candidate);
    if (allowed.length >= remainingCap) break;
  }
  return allowed;
}
