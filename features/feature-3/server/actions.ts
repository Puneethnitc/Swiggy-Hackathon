"use server";

import { z } from "zod";
import { estimationQualityFor } from "@/features/feature-3/lib/nutrition";
import {
  parsePhotoInputSchema,
  parseTextInputSchema,
  profileInputSchema,
  saveMealInputSchema,
} from "@/features/feature-3/lib/schemas";
import type {
  ActionResult,
  AssistantTurnResult,
  CartAddResult,
  Feature3Profile,
  MealPreview,
  MealSlot,
  NotificationItem,
  NutriState,
} from "@/features/feature-3/lib/types";
import {
  buildHistory,
  buildTodaySummary,
  buildWeeklySummary,
  deleteMealLog,
  listAllMealsForExport,
  saveMealLog,
} from "@/features/feature-3/server/diary";
import { Feature3Error } from "@/features/feature-3/server/errors";
import { checkLiveRuntime } from "@/features/feature-3/server/live-runtime";
import {
  evaluateAndPersistNotifications,
  loadNotifications,
  updateNotificationStatus,
} from "@/features/feature-3/server/notifications";
import {
  buildManualPreview,
  parseMealFromPhoto,
  parseMealFromText,
} from "@/features/feature-3/server/parse-meal";
import {
  deleteFeature3Data,
  getFeature3Profile,
  saveFeature3Profile,
} from "@/features/feature-3/server/profile";
import { addFoodRecommendationToDiary } from "@/features/feature-3/server/recommendations";
import { addRecommendationToCart } from "@/features/feature-3/server/ordering";
import { resolveActor } from "@/features/feature-3/server/session";
import {
  loadThreadMessages,
  runAssistantTurn,
} from "@/features/feature-3/server/assistant";
import { getSwiggyConnectionState } from "@/features/feature-3/server/swiggy";
import type { Actor } from "@/features/feature-3/lib/types";

function safeDiagnostic(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(
      /("?(?:access_token|refresh_token|token|authorization|api_key)"?\s*[:=]\s*"?)([^"\s&,}]+)/gi,
      "$1[redacted]",
    );
}

function logUnknownError(scope: string, error: unknown): void {
  console.error(`[feature-3] ${scope} failed: ${safeDiagnostic(error)}`);
}

function errorResult<T>(error: unknown): ActionResult<T> {
  if (error instanceof Feature3Error) {
    return { ok: false, code: error.code, error: error.message };
  }
  logUnknownError("action", error);
  return {
    ok: false,
    code: "ERROR",
    error: "Something went wrong. Please try again.",
  };
}

function assertRuntime(): void {
  const check = checkLiveRuntime();
  if (!check.ok) {
    throw new Feature3Error(
      "CONFIG_ERROR",
      `${check.message} Missing: ${check.missing.join(", ")}.`,
    );
  }
}

async function requireActor(): Promise<Actor> {
  assertRuntime();
  const actor = await resolveActor();
  if (!actor) {
    throw new Feature3Error(
      "NO_CAMPUS_PASS",
      "Verify your college email with Campus Pass to use Nutri.",
    );
  }
  return actor;
}

export async function loadNutriState(): Promise<NutriState> {
  try {
    const runtime = checkLiveRuntime();
    if (!runtime.ok) {
      return {
        status: "config-error",
        missing: runtime.missing,
        message: runtime.message,
      };
    }
    const actor = await resolveActor();
    if (!actor) return { status: "campus-required" };

    const [profile, swiggy] = await Promise.all([
      getFeature3Profile(actor.profileId),
      getSwiggyConnectionState(),
    ]);
    const [today, weekly, history] = await Promise.all([
      profile
        ? buildTodaySummary(actor.profileId, profile)
        : Promise.resolve(null),
      buildWeeklySummary(actor.profileId),
      buildHistory(actor.profileId, 14),
    ]);
    const [thread, notifications] = await Promise.all([
      loadThreadMessages(actor.profileId),
      profile && today
        ? evaluateAndPersistNotifications({
            userId: actor.profileId,
            profile,
            today,
            weekly,
            history,
          })
        : loadNotifications(actor.profileId),
    ]);
    return {
      status: "ready",
      actor,
      profile,
      swiggy,
      today,
      weekly,
      history,
      notifications,
      thread,
    };
  } catch (error) {
    if (error instanceof Feature3Error) {
      return { status: "error", message: error.message };
    }
    logUnknownError("state load", error);
    return {
      status: "error",
      message: "Could not load Nutri. Please refresh and try again.",
    };
  }
}

export async function saveNutriProfile(
  input: unknown,
): Promise<ActionResult<Feature3Profile>> {
  try {
    const actor = await requireActor();
    const parsed = profileInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new Feature3Error(
        "VALIDATION",
        parsed.error.issues
          .slice(0, 4)
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; "),
      );
    }
    const profile = await saveFeature3Profile(actor.profileId, parsed.data);
    return { ok: true, data: profile };
  } catch (error) {
    return errorResult(error);
  }
}

export async function parseTextMeal(
  input: unknown,
): Promise<ActionResult<MealPreview>> {
  try {
    await requireActor();
    const parsed = parseTextInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new Feature3Error(
        "VALIDATION",
        "Describe your meal in 2 to 1000 characters.",
      );
    }
    const preview = await parseMealFromText(parsed.data.text);
    return { ok: true, data: preview };
  } catch (error) {
    return errorResult(error);
  }
}

export async function parsePhotoMeal(
  input: unknown,
): Promise<ActionResult<MealPreview>> {
  try {
    await requireActor();
    const parsed = parsePhotoInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new Feature3Error(
        "VALIDATION",
        parsed.error.issues[0]?.message ?? "Upload a valid photo.",
      );
    }
    const preview = await parseMealFromPhoto({
      imageDataUrl: parsed.data.imageDataUrl,
    });
    return { ok: true, data: preview };
  } catch (error) {
    return errorResult(error);
  }
}

export async function startManualMeal(): Promise<ActionResult<MealPreview>> {
  try {
    await requireActor();
    return { ok: true, data: buildManualPreview() };
  } catch (error) {
    return errorResult(error);
  }
}

export async function saveMeal(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  try {
    const actor = await requireActor();
    const parsed = saveMealInputSchema.safeParse(input);
    if (!parsed.success) {
      throw new Feature3Error(
        "VALIDATION",
        parsed.error.issues
          .slice(0, 4)
          .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
          .join("; "),
      );
    }
    const quality = estimationQualityFor(parsed.data.items);
    const profile = await getFeature3Profile(actor.profileId);
    const inputToSave =
      parsed.data.source === "photo" &&
      profile?.photoStorageOptIn !== true
        ? { ...parsed.data, imageSha256: null }
        : parsed.data;
    const meal = await saveMealLog(actor.profileId, inputToSave, quality);
    return { ok: true, data: { id: meal.id } };
  } catch (error) {
    return errorResult(error);
  }
}

export async function deleteMeal(input: unknown): Promise<ActionResult<{ deleted: true }>> {
  try {
    const actor = await requireActor();
    const parsed = z
      .object({ id: z.string().uuid() })
      .safeParse(input);
    if (!parsed.success) {
      throw new Feature3Error("VALIDATION", "Invalid meal id.");
    }
    await deleteMealLog(actor.profileId, parsed.data.id);
    return { ok: true, data: { deleted: true } };
  } catch (error) {
    return errorResult(error);
  }
}

export async function sendAssistantMessage(
  input: unknown,
): Promise<ActionResult<AssistantTurnResult>> {
  try {
    const actor = await requireActor();
    const message =
      typeof input === "object" && input !== null && "message" in input
        ? (input as { message: unknown }).message
        : undefined;
    const parsed = z
      .object({ message: z.string().trim().min(1).max(1000) })
      .safeParse({ message });
    if (!parsed.success) {
      throw new Feature3Error(
        "VALIDATION",
        "Write a message between 1 and 1000 characters.",
      );
    }
    const profile = await getFeature3Profile(actor.profileId);
    if (!profile) {
      throw new Feature3Error(
        "NO_PROFILE",
        "Create your profile and targets before asking Nutri for recommendations.",
      );
    }
    const today = await buildTodaySummary(actor.profileId, profile);
    const weekly = await buildWeeklySummary(actor.profileId);
    const turn = await runAssistantTurn({
      actor,
      profile,
      today,
      weekly,
      message: parsed.data.message,
    });
    return { ok: true, data: turn };
  } catch (error) {
    return errorResult(error);
  }
}

export async function markNotification(
  input: unknown,
): Promise<ActionResult<NotificationItem[]>> {
  try {
    const actor = await requireActor();
    const parsed = z
      .object({
        id: z.string().uuid(),
        status: z.enum(["read", "dismissed"]),
      })
      .safeParse(input);
    if (!parsed.success) {
      throw new Feature3Error("VALIDATION", "Invalid notification.");
    }
    const items = await updateNotificationStatus(
      actor.profileId,
      parsed.data.id,
      parsed.data.status,
    );
    return { ok: true, data: items };
  } catch (error) {
    return errorResult(error);
  }
}

export async function exportNutriData(): Promise<
  ActionResult<{ json: string }>
> {
  try {
    const actor = await requireActor();
    const [profile, meals] = await Promise.all([
      getFeature3Profile(actor.profileId),
      listAllMealsForExport(actor.profileId),
    ]);
    const json = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        profile,
        meals,
        note: "Estimates only; not medical advice. Prices are logged spend in paise.",
      },
      null,
      2,
    );
    return { ok: true, data: { json } };
  } catch (error) {
    return errorResult(error);
  }
}

export async function deleteNutriData(): Promise<
  ActionResult<{ deleted: true }>
> {
  try {
    const actor = await requireActor();
    await deleteFeature3Data(actor.profileId);
    return { ok: true, data: { deleted: true } };
  } catch (error) {
    return errorResult(error);
  }
}

export async function addRecommendedMealToDiary(
  input: unknown,
): Promise<ActionResult<{ id: string; mealSlot: MealSlot }>> {
  try {
    const actor = await requireActor();
    const parsed = z
      .object({
        externalId: z.string().trim().min(1).max(200),
        mealSlot: z
          .enum(["breakfast", "lunch", "dinner", "snack", "other"])
          .optional(),
      })
      .safeParse(input);
    if (!parsed.success) {
      throw new Feature3Error("VALIDATION", "Invalid recommendation.");
    }
    const result = await addFoodRecommendationToDiary({
      userId: actor.profileId,
      externalId: parsed.data.externalId,
      mealSlot: parsed.data.mealSlot,
    });
    return { ok: true, data: result };
  } catch (error) {
    return errorResult(error);
  }
}

export async function addRecommendedItemToCart(
  input: unknown,
): Promise<ActionResult<CartAddResult>> {
  try {
    const actor = await requireActor();
    const parsed = z
      .object({
        vertical: z.enum(["food", "instamart"]),
        externalId: z.string().trim().min(1).max(300),
        quantity: z.number().int().min(1).max(10).optional(),
      })
      .safeParse(input);
    if (!parsed.success) {
      throw new Feature3Error("VALIDATION", "Invalid cart request.");
    }
    const result = await addRecommendationToCart({
      userId: actor.profileId,
      vertical: parsed.data.vertical,
      externalId: parsed.data.externalId,
      quantity: parsed.data.quantity ?? 1,
    });
    return { ok: true, data: result };
  } catch (error) {
    return errorResult(error);
  }
}
