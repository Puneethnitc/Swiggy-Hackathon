import {
  remainingBudgetPaise,
  sumSpendPaise,
} from "@/features/feature-3/lib/budget";
import { sumNutrition } from "@/features/feature-3/lib/nutrition";
import {
  istDateKey,
  istDateKeyOffset,
  istDayRangeUtc,
  istMonthRangeUtc,
  MEAL_SLOTS,
} from "@/features/feature-3/lib/dates";
import { calculateTargets } from "@/features/feature-3/lib/targets";
import type { SaveMealInput } from "@/features/feature-3/lib/schemas";
import type {
  DayHistory,
  Feature3Profile,
  MealItem,
  MealLog,
  MealSlot,
  Targets,
  TodaySummary,
  WeeklySummary,
} from "@/features/feature-3/lib/types";
import {
  asNumber,
  asRecord,
  asString,
  getFeature3Db,
} from "@/features/feature-3/server/db";
import { DEFAULT_PROFILE_DRAFT } from "@/features/feature-3/lib/profile-draft";

function mapItemRow(raw: unknown): MealItem {
  const row = asRecord(raw);
  return {
    id: asString(row.id),
    name: asString(row.name, "Item"),
    quantityText: asString(row.quantity_text, "1 serving"),
    quantity: asNumber(row.quantity, 1),
    unit: asString(row.unit, "serving"),
    calories: asNumber(row.calories),
    proteinG: asNumber(row.protein_g),
    carbsG: asNumber(row.carbs_g),
    fatG: asNumber(row.fat_g),
    compositionKey:
      typeof row.composition_key === "string" ? row.composition_key : null,
    nutritionSource: asString(
      row.nutrition_source,
      "ai_estimate",
    ) as MealItem["nutritionSource"],
    confidence:
      typeof row.confidence === "number" ? row.confidence : null,
    pricePaise: asNumber(row.price_paise),
  };
}

function mapMealRow(raw: unknown, items: MealItem[]): MealLog {
  const row = asRecord(raw);
  return {
    id: asString(row.id),
    consumedAt: asString(row.consumed_at, new Date().toISOString()),
    mealSlot: asString(row.meal_slot, "other") as MealSlot,
    source: asString(row.source, "manual") as MealLog["source"],
    inputText: typeof row.input_text === "string" ? row.input_text : null,
    imageSha256:
      typeof row.image_sha256 === "string" ? row.image_sha256 : null,
    isMessMeal: row.is_mess_meal === true,
    calories: asNumber(row.calories),
    proteinG: asNumber(row.protein_g),
    carbsG: asNumber(row.carbs_g),
    fatG: asNumber(row.fat_g),
    spendPaise: asNumber(row.spend_paise),
    estimationQuality: asString(
      row.estimation_quality,
      "medium",
    ) as MealLog["estimationQuality"],
    items,
  };
}

async function loadMealsInRange(
  userId: string,
  startIso: string,
  endIso: string,
): Promise<MealLog[]> {
  const db = getFeature3Db();
  const { data: logs, error } = await db
    .from("feature3_meal_logs")
    .select("*")
    .eq("user_id", userId)
    .gte("consumed_at", startIso)
    .lt("consumed_at", endIso)
    .order("consumed_at", { ascending: false });
  if (error) throw new Error(`Meal logs load failed: ${error.message}`);
  const logRows = (logs ?? []) as unknown[];
  if (logRows.length === 0) return [];
  const ids = logRows
    .map((row) => asString(asRecord(row).id))
    .filter(Boolean);
  const { data: itemRows, error: itemError } = await db
    .from("feature3_meal_items")
    .select("*")
    .eq("user_id", userId)
    .in("meal_log_id", ids)
    .order("created_at", { ascending: true });
  if (itemError) {
    throw new Error(`Meal items load failed: ${itemError.message}`);
  }
  const byMeal = new Map<string, MealItem[]>();
  for (const raw of (itemRows ?? []) as unknown[]) {
    const row = asRecord(raw);
    const mealId = asString(row.meal_log_id);
    const list = byMeal.get(mealId) ?? [];
    list.push(mapItemRow(row));
    byMeal.set(mealId, list);
  }
  return logRows.map((row) => {
    const id = asString(asRecord(row).id);
    return mapMealRow(row, byMeal.get(id) ?? []);
  });
}

function targetsFor(profile: Feature3Profile | null): Targets {
  if (profile) {
    return {
      calories: profile.targetCalories,
      proteinG: profile.targetProteinG,
      carbsG: profile.targetCarbsG,
      fatG: profile.targetFatG,
      source: profile.targetsSource,
      notes: ["Targets are estimates, not medical advice."],
      missingInfo: [],
    };
  }
  return calculateTargets({
    ...DEFAULT_PROFILE_DRAFT,
    overrideCalories: null,
    overrideProteinG: null,
  });
}

export async function buildTodaySummary(
  userId: string,
  profile: Feature3Profile | null,
  now: Date = new Date(),
): Promise<TodaySummary> {
  const nowIso = now.toISOString();
  const dateKey = istDateKey(nowIso);
  const { startIso, endIso } = istDayRangeUtc(dateKey);
  const meals = await loadMealsInRange(userId, startIso, endIso);
  const totals = sumNutrition(meals);
  const spendPaise = sumSpendPaise(meals.map((meal) => meal.spendPaise));
  const dailyBudgetPaise = profile?.dailyBudgetPaise ?? 15000;

  const month = istMonthRangeUtc(dateKey);
  const monthMeals = await loadMealsInRange(
    userId,
    month.startIso,
    month.endIso,
  );
  const monthlySpendPaise = sumSpendPaise(
    monthMeals.map((meal) => meal.spendPaise),
  );
  const monthlyBudgetPaise = profile?.monthlyBudgetPaise ?? 450000;

  return {
    date: dateKey,
    meals,
    totals,
    spendPaise,
    dailyBudgetPaise,
    remainingBudgetPaise: remainingBudgetPaise(dailyBudgetPaise, spendPaise),
    monthlySpendPaise,
    monthlyBudgetPaise,
    remainingMonthlyBudgetPaise: remainingBudgetPaise(
      monthlyBudgetPaise,
      monthlySpendPaise,
    ),
    targets: targetsFor(profile),
  };
}

export async function buildHistory(
  userId: string,
  days = 14,
  now: Date = new Date(),
): Promise<DayHistory[]> {
  const keys: string[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    keys.push(istDateKeyOffset(-offset, now));
  }
  const start = istDayRangeUtc(keys[0]);
  const end = istDayRangeUtc(keys[keys.length - 1]);
  const meals = await loadMealsInRange(userId, start.startIso, end.endIso);
  const byDate = new Map<string, MealLog[]>();
  for (const meal of meals) {
    const key = istDateKey(meal.consumedAt);
    const list = byDate.get(key) ?? [];
    list.push(meal);
    byDate.set(key, list);
  }
  return keys
    .map((date) => {
      const dayMeals = byDate.get(date) ?? [];
      const slots = Array.from(
        new Set(dayMeals.map((meal) => meal.mealSlot)),
      ).sort(
        (a, b) => MEAL_SLOTS.indexOf(a) - MEAL_SLOTS.indexOf(b),
      );
      return {
        date,
        meals: dayMeals,
        totals: sumNutrition(dayMeals),
        spendPaise: sumSpendPaise(dayMeals.map((meal) => meal.spendPaise)),
        mealSlots: slots,
      };
    })
    .reverse();
}

export async function buildWeeklySummary(
  userId: string,
  now: Date = new Date(),
): Promise<WeeklySummary> {
  const days = (await buildHistory(userId, 7, now)).slice().reverse();
  const totalCalories = days.reduce(
    (sum, day) => sum + day.totals.calories,
    0,
  );
  const totalProteinG = Math.round(
    days.reduce((sum, day) => sum + day.totals.proteinG, 0) * 10,
  ) / 10;
  const totalSpendPaise = sumSpendPaise(days.map((day) => day.spendPaise));
  const logged = days.filter((day) => day.meals.length > 0);
  const todayKey = istDateKey(now.toISOString());
  const pastLogged = logged.filter((day) => day.date < todayKey);
  const breakfastDays = logged.filter((day) =>
    day.mealSlots.includes("breakfast"),
  ).length;
  const skippedBreakfastDays = pastLogged.filter(
    (day) => !day.mealSlots.includes("breakfast"),
  ).length;
  return {
    days,
    totalCalories,
    totalProteinG,
    totalSpendPaise,
    daysLogged: logged.length,
    breakfastDays,
    skippedBreakfastDays,
    avgProteinG:
      logged.length > 0
        ? Math.round((totalProteinG / logged.length) * 10) / 10
        : 0,
  };
}

export async function saveMealLog(
  userId: string,
  input: SaveMealInput,
  estimationQuality: MealLog["estimationQuality"],
): Promise<MealLog> {
  const db = getFeature3Db();
  const totals = sumNutrition(input.items);
  const now = new Date().toISOString();
  const consumedAt = input.consumedAt ?? now;
  const { data: logRow, error } = await db
    .from("feature3_meal_logs")
    .insert({
      user_id: userId,
      consumed_at: consumedAt,
      meal_slot: input.mealSlot,
      source: input.source,
      input_text: input.inputText ?? null,
      image_sha256: input.imageSha256 ?? null,
      is_mess_meal: input.isMessMeal,
      calories: totals.calories,
      protein_g: totals.proteinG,
      carbs_g: totals.carbsG,
      fat_g: totals.fatG,
      spend_paise: input.spendPaise,
      estimation_quality: estimationQuality,
    })
    .select("*")
    .single();
  if (error || !logRow) {
    throw new Error(`Meal save failed: ${error?.message ?? "unknown error"}`);
  }
  const mealId = asString(asRecord(logRow).id);
  const { data: itemRows, error: itemError } = await db
    .from("feature3_meal_items")
    .insert(
      input.items.map((item) => ({
        user_id: userId,
        meal_log_id: mealId,
        name: item.name,
        quantity_text: item.quantityText,
        quantity: item.quantity,
        unit: item.unit,
        calories: item.calories,
        protein_g: item.proteinG,
        carbs_g: item.carbsG,
        fat_g: item.fatG,
        composition_key: item.compositionKey,
        nutrition_source: item.nutritionSource,
        confidence: item.confidence,
        price_paise: item.pricePaise,
      })),
    )
    .select("*");
  if (itemError) {
    await db
      .from("feature3_meal_logs")
      .delete()
      .eq("id", mealId)
      .eq("user_id", userId);
    throw new Error(`Meal items save failed: ${itemError.message}`);
  }
  return mapMealRow(
    logRow,
    ((itemRows ?? []) as unknown[]).map(mapItemRow),
  );
}

export async function deleteMealLog(
  userId: string,
  mealId: string,
): Promise<void> {
  const db = getFeature3Db();
  const { error } = await db
    .from("feature3_meal_logs")
    .delete()
    .eq("id", mealId)
    .eq("user_id", userId);
  if (error) throw new Error(`Meal delete failed: ${error.message}`);
}

export async function listAllMealsForExport(
  userId: string,
): Promise<MealLog[]> {
  const db = getFeature3Db();
  const { data: logs, error } = await db
    .from("feature3_meal_logs")
    .select("*")
    .eq("user_id", userId)
    .order("consumed_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(`Export failed: ${error.message}`);
  const logRows = (logs ?? []) as unknown[];
  if (logRows.length === 0) return [];
  const ids = logRows.map((row) => asString(asRecord(row).id));
  const { data: itemRows, error: itemError } = await db
    .from("feature3_meal_items")
    .select("*")
    .eq("user_id", userId)
    .in("meal_log_id", ids);
  if (itemError) throw new Error(`Export items failed: ${itemError.message}`);
  const byMeal = new Map<string, MealItem[]>();
  for (const raw of (itemRows ?? []) as unknown[]) {
    const row = asRecord(raw);
    const list = byMeal.get(asString(row.meal_log_id)) ?? [];
    list.push(mapItemRow(row));
    byMeal.set(asString(row.meal_log_id), list);
  }
  return logRows.map((row) =>
    mapMealRow(row, byMeal.get(asString(asRecord(row).id)) ?? []),
  );
}
