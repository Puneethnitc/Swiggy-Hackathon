import { calculateTargets } from "@/features/feature-3/lib/targets";
import type { Feature3Profile } from "@/features/feature-3/lib/types";
import type { ProfileInput } from "@/features/feature-3/lib/schemas";
import {
  asNullableNumber,
  asNumber,
  asRecord,
  asString,
  asStringArray,
  getFeature3Db,
} from "@/features/feature-3/server/db";

function mapProfileRow(raw: unknown): Feature3Profile | null {
  if (!raw) return null;
  const row = asRecord(raw);
  const userId = asString(row.user_id);
  if (!userId) return null;
  return {
    userId,
    age: asNullableNumber(row.age),
    heightCm: asNullableNumber(row.height_cm),
    weightKg: asNullableNumber(row.weight_kg),
    sex: asString(row.sex, "unspecified") as Feature3Profile["sex"],
    diet: asString(row.diet, "vegetarian") as Feature3Profile["diet"],
    allergies: asStringArray(row.allergies),
    restrictions: asStringArray(row.restrictions),
    goal: asString(row.goal, "maintain") as Feature3Profile["goal"],
    activityLevel: asString(
      row.activity_level,
      "moderate",
    ) as Feature3Profile["activityLevel"],
    messAvailable: row.mess_available !== false,
    dailyBudgetPaise: asNumber(row.daily_budget_paise, 15000),
    monthlyBudgetPaise: asNumber(row.monthly_budget_paise, 450000),
    targetCalories: asNumber(row.target_calories, 2000),
    targetProteinG: asNumber(row.target_protein_g, 60),
    targetCarbsG: asNumber(row.target_carbs_g, 260),
    targetFatG: asNumber(row.target_fat_g, 55),
    targetsSource:
      row.targets_source === "user_override" ? "user_override" : "estimated",
    targetsUpdatedAt:
      typeof row.targets_updated_at === "string"
        ? row.targets_updated_at
        : null,
    healthDataConsent: row.health_data_consent === true,
    notificationOptIn: row.notification_opt_in === true,
    orderHistoryImportOptIn: row.order_history_import_opt_in === true,
    photoStorageOptIn: row.photo_storage_opt_in === true,
    quietHoursStart: asNumber(row.quiet_hours_start, 22),
    quietHoursEnd: asNumber(row.quiet_hours_end, 7),
    dailyNotificationCap: asNumber(row.daily_notification_cap, 3),
    createdAt: asString(row.created_at, new Date().toISOString()),
    updatedAt: asString(row.updated_at, new Date().toISOString()),
  };
}

export async function getFeature3Profile(
  userId: string,
): Promise<Feature3Profile | null> {
  const db = getFeature3Db();
  const { data, error } = await db
    .from("feature3_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(`Profile load failed: ${error.message}`);
  return mapProfileRow(data);
}

export async function saveFeature3Profile(
  userId: string,
  input: ProfileInput,
): Promise<Feature3Profile> {
  const targets = calculateTargets({
    age: input.age,
    heightCm: input.heightCm,
    weightKg: input.weightKg,
    sex: input.sex,
    goal: input.goal,
    activityLevel: input.activityLevel,
    overrideCalories: input.overrideCalories,
    overrideProteinG: input.overrideProteinG,
  });
  const db = getFeature3Db();
  const now = new Date().toISOString();
  const { data, error } = await db
    .from("feature3_profiles")
    .upsert(
      {
        user_id: userId,
        age: input.age,
        height_cm: input.heightCm,
        weight_kg: input.weightKg,
        sex: input.sex,
        diet: input.diet,
        allergies: input.allergies,
        restrictions: input.restrictions,
        goal: input.goal,
        activity_level: input.activityLevel,
        mess_available: input.messAvailable,
        daily_budget_paise: input.dailyBudgetPaise,
        monthly_budget_paise: input.monthlyBudgetPaise,
        target_calories: targets.calories,
        target_protein_g: targets.proteinG,
        target_carbs_g: targets.carbsG,
        target_fat_g: targets.fatG,
        targets_source: targets.source,
        targets_updated_at: now,
        health_data_consent: input.healthDataConsent,
        notification_opt_in: input.notificationOptIn,
        order_history_import_opt_in: input.orderHistoryImportOptIn,
        photo_storage_opt_in: input.photoStorageOptIn,
        quiet_hours_start: input.quietHoursStart,
        quiet_hours_end: input.quietHoursEnd,
        daily_notification_cap: input.dailyNotificationCap,
        updated_at: now,
      },
      { onConflict: "user_id" },
    )
    .select("*")
    .single();
  if (error || !data) {
    throw new Error(`Profile save failed: ${error?.message ?? "unknown error"}`);
  }
  const saved = mapProfileRow(data);
  if (!saved) throw new Error("Profile save returned an unexpected row.");
  return saved;
}

export async function deleteFeature3Data(userId: string): Promise<void> {
  const db = getFeature3Db();
  const tables = [
    "feature3_recommendations",
    "feature3_messages",
    "feature3_threads",
    "feature3_meal_items",
    "feature3_meal_logs",
    "feature3_external_orders",
    "feature3_notifications",
    "feature3_profiles",
  ] as const;
  for (const table of tables) {
    const { error } = await db.from(table).delete().eq("user_id", userId);
    if (error) {
      throw new Error(`NutriMate data delete failed (${table}): ${error.message}`);
    }
  }
}
