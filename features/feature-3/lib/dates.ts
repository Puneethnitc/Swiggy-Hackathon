import type { MealSlot } from "@/features/feature-3/lib/types";

export function istDateKey(iso: string | Date): string {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = Object.fromEntries(
    formatter
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function istDateKeyOffset(daysOffset: number, from: Date = new Date()): string {
  return istDateKey(new Date(from.getTime() + daysOffset * 86_400_000));
}

export function istDayRangeUtc(dateKey: string): { startIso: string; endIso: string } {
  // IST is UTC+05:30 with no DST.
  const startMs = Date.parse(`${dateKey}T00:00:00+05:30`);
  return {
    startIso: new Date(startMs).toISOString(),
    endIso: new Date(startMs + 86_400_000).toISOString(),
  };
}

export function istMonthRangeUtc(dateKey: string): { startIso: string; endIso: string } {
  const [year, month] = dateKey.split("-").map(Number);
  const startIso = new Date(
    Date.parse(
      `${year}-${String(month).padStart(2, "0")}-01T00:00:00+05:30`,
    ),
  ).toISOString();
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  const endIso = new Date(
    Date.parse(
      `${nextYear}-${String(nextMonth).padStart(2, "0")}-01T00:00:00+05:30`,
    ),
  ).toISOString();
  return { startIso, endIso };
}

export function formatIstDateLabel(dateKey: string, nowIso = new Date().toISOString()): string {
  const today = istDateKey(nowIso);
  if (dateKey === today) return "Today";
  const yesterday = istDateKeyOffset(-1, new Date(nowIso));
  if (dateKey === yesterday) return "Yesterday";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${dateKey}T12:00:00Z`));
}

export function formatIstTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

export const MEAL_SLOTS: MealSlot[] = [
  "breakfast",
  "lunch",
  "dinner",
  "snack",
  "other",
];

export function nextMealSlot(now: Date = new Date()): MealSlot {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Kolkata",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(now),
  );
  if (hour >= 5 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 16) return "lunch";
  if (hour >= 16 && hour < 19) return "snack";
  if (hour >= 19 && hour < 23) return "dinner";
  return "other";
}
