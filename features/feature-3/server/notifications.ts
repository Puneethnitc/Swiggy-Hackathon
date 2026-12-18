import {
  applyNotificationPolicy,
  evaluateProactiveRules,
  istClock,
} from "@/features/feature-3/lib/proactive";
import type {
  DayHistory,
  Feature3Profile,
  NotificationItem,
  TodaySummary,
  WeeklySummary,
} from "@/features/feature-3/lib/types";
import {
  asRecord,
  asString,
  getFeature3Db,
} from "@/features/feature-3/server/db";

function mapNotificationRow(raw: unknown): NotificationItem {
  const row = asRecord(raw);
  return {
    id: asString(row.id),
    dedupeKey: asString(row.dedupe_key),
    kind: asString(row.kind, "reminder"),
    title: asString(row.title, "NutriMate"),
    body: asString(row.body),
    status: asString(row.status, "unread") as NotificationItem["status"],
    createdAt: asString(row.created_at, new Date().toISOString()),
    readAt: typeof row.read_at === "string" ? row.read_at : null,
  };
}

export async function loadNotifications(
  userId: string,
): Promise<NotificationItem[]> {
  const db = getFeature3Db();
  const { data, error } = await db
    .from("feature3_notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw new Error(`Notifications load failed: ${error.message}`);
  return ((data ?? []) as unknown[]).map(mapNotificationRow);
}

export async function evaluateAndPersistNotifications(input: {
  userId: string;
  profile: Feature3Profile;
  today: TodaySummary;
  weekly: WeeklySummary;
  history: DayHistory[];
  now?: Date;
}): Promise<NotificationItem[]> {
  const now = input.now ?? new Date();
  const nowIso = now.toISOString();
  const db = getFeature3Db();

  const candidates = evaluateProactiveRules({
    nowIso,
    profile: {
      notificationOptIn: input.profile.notificationOptIn,
      quietHoursStart: input.profile.quietHoursStart,
      quietHoursEnd: input.profile.quietHoursEnd,
      dailyCap: input.profile.dailyNotificationCap,
      dailyBudgetPaise: input.profile.dailyBudgetPaise,
      targetProteinG: input.profile.targetProteinG,
      messAvailable: input.profile.messAvailable,
    },
    today: {
      date: input.today.date,
      proteinG: input.today.totals.proteinG,
      calories: input.today.totals.calories,
      spendPaise: input.today.spendPaise,
      mealSlots: input.today.meals.map((meal) => meal.mealSlot),
      messMeals: input.today.meals
        .filter((meal) => meal.isMessMeal)
        .map((meal) => ({
          id: meal.id,
          name:
            meal.items.map((item) => item.name).join(", ") || "Mess meal",
          proteinG: meal.proteinG,
        })),
    },
    weekly: {
      days: input.history.map((day) => ({
        date: day.date,
        mealSlots: day.mealSlots,
      })),
    },
  });

  const existingRows = await db
    .from("feature3_notifications")
    .select("dedupe_key,created_at")
    .eq("user_id", input.userId)
    .limit(1000);
  if (existingRows.error) {
    throw new Error(
      `Notification history load failed: ${existingRows.error.message}`,
    );
  }
  const rows = (existingRows.data ?? []) as unknown[];
  const todayKey = istClock(nowIso).date;
  const existingDedupeKeys = rows.map((row) =>
    asString(asRecord(row).dedupe_key),
  );
  const deliveredTodayCount = rows.filter(
    (row) => istClock(asString(asRecord(row).created_at)).date === todayKey,
  ).length;

  const allowed = applyNotificationPolicy(candidates, {
    profile: {
      notificationOptIn: input.profile.notificationOptIn,
      quietHoursStart: input.profile.quietHoursStart,
      quietHoursEnd: input.profile.quietHoursEnd,
      dailyCap: input.profile.dailyNotificationCap,
      dailyBudgetPaise: input.profile.dailyBudgetPaise,
      targetProteinG: input.profile.targetProteinG,
      messAvailable: input.profile.messAvailable,
    },
    nowIso,
    existingDedupeKeys,
    deliveredTodayCount,
  });

  if (allowed.length > 0) {
    const { error } = await db.from("feature3_notifications").upsert(
      allowed.map((candidate) => ({
        user_id: input.userId,
        dedupe_key: candidate.dedupeKey,
        kind: candidate.kind,
        title: candidate.title,
        body: candidate.body,
        payload: candidate.payload,
      })),
      { onConflict: "user_id,dedupe_key", ignoreDuplicates: true },
    );
    if (error) {
      throw new Error(`Notification save failed: ${error.message}`);
    }
  }

  return loadNotifications(input.userId);
}

export async function updateNotificationStatus(
  userId: string,
  id: string,
  status: "read" | "dismissed",
): Promise<NotificationItem[]> {
  const db = getFeature3Db();
  const { error } = await db
    .from("feature3_notifications")
    .update({
      status,
      read_at: status === "read" ? new Date().toISOString() : null,
    })
    .eq("id", id)
    .eq("user_id", userId);
  if (error) throw new Error(`Notification update failed: ${error.message}`);
  return loadNotifications(userId);
}
