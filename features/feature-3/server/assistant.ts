import { NimError, textJson } from "@/shared/nim/client";
import { formatPaise } from "@/shared/lib/money";
import {
  FOOD_ONLY_REPLY,
  MEDICAL_LIMIT_REPLY,
  isMedicalRequest,
  isObviouslyOffTopic,
  sanitizeAssistantPlan,
} from "@/features/feature-3/lib/guardrails";
import {
  defaultQueryForIntent,
  planRequiresMcp,
  toAssistantPlan,
} from "@/features/feature-3/lib/intent";
import {
  assistantPlanSchema,
  assistantMessageInputSchema,
} from "@/features/feature-3/lib/schemas";
import {
  ASSISTANT_PLANNER_SYSTEM_PROMPT,
  assistantPlannerUserPrompt,
} from "@/features/feature-3/lib/prompts";
import type {
  Actor,
  AssistantIntent,
  AssistantMessage,
  AssistantPlan,
  AssistantTurnResult,
  Feature3Profile,
  RecommendationCard,
  TodaySummary,
  Vertical,
  WeeklySummary,
} from "@/features/feature-3/lib/types";
import { formatIstTime } from "@/features/feature-3/lib/dates";
import {
  asRecord,
  asString,
  getFeature3Db,
} from "@/features/feature-3/server/db";
import { Feature3Error } from "@/features/feature-3/server/errors";
import {
  describeMcpFailure,
  fetchDineoutRecommendations,
  fetchFoodRecommendations,
  fetchInstamartRecommendations,
} from "@/features/feature-3/server/recommendations";
import { getSwiggyConnectionState } from "@/features/feature-3/server/swiggy";

async function ensureThread(userId: string): Promise<string> {
  const db = getFeature3Db();
  const { data: existing, error } = await db
    .from("feature3_threads")
    .select("id")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`Chat thread load failed: ${error.message}`);
  if (existing) return asString(asRecord(existing).id);
  const { data: created, error: createError } = await db
    .from("feature3_threads")
    .insert({ user_id: userId, title: "NutriMate chat" })
    .select("id")
    .single();
  if (createError || !created) {
    throw new Error(
      `Chat thread create failed: ${createError?.message ?? "unknown error"}`,
    );
  }
  return asString(asRecord(created).id);
}

export async function loadThreadMessages(
  userId: string,
): Promise<AssistantMessage[]> {
  const db = getFeature3Db();
  const { data: existing, error: threadError } = await db
    .from("feature3_threads")
    .select("id")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (threadError) {
    throw new Error(`Chat thread load failed: ${threadError.message}`);
  }
  if (!existing) return [];
  const threadId = asString(asRecord(existing).id);
  const { data, error } = await db
    .from("feature3_messages")
    .select("*")
    .eq("user_id", userId)
    .eq("thread_id", threadId)
    .in("role", ["user", "assistant"])
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) throw new Error(`Chat load failed: ${error.message}`);
  const rows = ((data ?? []) as unknown[]).slice().reverse();
  return rows.map((raw) => {
    const row = asRecord(raw);
    const payload = asRecord(row.structured_payload);
    const cards = Array.isArray(payload.cards)
      ? (payload.cards as RecommendationCard[])
      : undefined;
    return {
      id: asString(row.id),
      role: asString(row.role, "assistant") as "user" | "assistant",
      content: asString(row.content),
      cards: cards && cards.length > 0 ? cards : undefined,
      notice: typeof payload.notice === "string" ? payload.notice : undefined,
      createdAt: asString(row.created_at, new Date().toISOString()),
    };
  });
}

async function appendMessage(input: {
  userId: string;
  threadId: string;
  role: "user" | "assistant";
  content: string;
  structured?: {
    cards?: RecommendationCard[];
    notice?: string;
    intent?: AssistantIntent;
  };
}): Promise<string> {
  const db = getFeature3Db();
  const { data, error } = await db
    .from("feature3_messages")
    .insert({
      user_id: input.userId,
      thread_id: input.threadId,
      role: input.role,
      content: input.content,
      structured_payload: input.structured ?? null,
    })
    .select("id")
    .single();
  if (error || !data) {
    throw new Error(
      `Chat message save failed: ${error?.message ?? "unknown error"}`,
    );
  }
  await db
    .from("feature3_threads")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", input.threadId)
    .eq("user_id", input.userId);
  return asString(asRecord(data).id);
}

async function persistRecommendations(
  userId: string,
  messageId: string,
  cards: RecommendationCard[],
): Promise<void> {
  if (cards.length === 0) return;
  const db = getFeature3Db();
  const { error } = await db.from("feature3_recommendations").insert(
    cards.map((card) => ({
      user_id: userId,
      message_id: messageId,
      vertical: card.vertical,
      external_id: card.id,
      name: card.name,
      price_paise: card.pricePaise ?? null,
      nutrition_estimate: card.nutritionEstimate,
      score: card.score ?? 0,
      reasons: card.why,
      live_payload: {
        restaurantName: card.restaurantName,
        priceBasis: card.priceBasis,
        variantLabel: card.variantLabel,
        inStock: card.inStock,
        areaName: card.areaName,
        cuisines: card.cuisines,
        distanceKm: card.distanceKm,
        rating: card.rating,
        fetchedAt: card.fetchedAt,
        allergenWarning: card.allergenWarning,
        vertical: card.vertical,
      },
      fetched_at: card.fetchedAt,
    })),
  );
  if (error) {
    throw new Error(`Recommendation save failed: ${error.message}`);
  }
}

function progressReply(
  profile: Feature3Profile,
  today: TodaySummary | null,
): string {
  if (!today) return "No diary summary is available yet.";
  const remainingCalories = Math.max(
    0,
    Math.round(today.targets.calories - today.totals.calories),
  );
  const remainingProtein = Math.max(
    0,
    Math.round((today.targets.proteinG - today.totals.proteinG) * 10) / 10,
  );
  return [
    `Today you logged ${today.meals.length} meal${today.meals.length === 1 ? "" : "s"}: about ${today.totals.calories} kcal and ${today.totals.proteinG} g protein (estimated).`,
    `Against your estimated targets, that leaves roughly ${remainingCalories} kcal and ${remainingProtein} g protein.`,
    `Food spend today is ${formatPaise(today.spendPaise)} of a ${formatPaise(today.dailyBudgetPaise)} daily budget (${formatPaise(today.remainingBudgetPaise)} remaining).`,
    `Targets are estimates for ${profile.goal.replace("_", " ")} and are not medical advice.`,
  ].join(" ");
}

function weeklyReply(weekly: WeeklySummary): string {
  if (weekly.daysLogged === 0) {
    return "You have not logged any meals in the last 7 days yet. Log a meal to start seeing your weekly summary.";
  }
  return [
    `In the last 7 days you logged meals on ${weekly.daysLogged} day${weekly.daysLogged === 1 ? "" : "s"}: about ${weekly.totalCalories} kcal and ${weekly.totalProteinG} g protein total (average ${weekly.avgProteinG} g protein on logged days).`,
    `Logged food spend is ${formatPaise(weekly.totalSpendPaise)}.`,
    `Breakfast was logged on ${weekly.breakfastDays} day${weekly.breakfastDays === 1 ? "" : "s"}.`,
  ].join(" ");
}

function serviceLabel(vertical: Vertical): string {
  if (vertical === "food") return "Food delivery";
  if (vertical === "instamart") return "Instamart";
  return "Dineout";
}

async function planTurn(input: {
  message: string;
  profile: Feature3Profile;
  today: TodaySummary | null;
  nowIso: string;
}): Promise<AssistantPlan> {
  const profileSummary = [
    `goal=${input.profile.goal}`,
    `diet=${input.profile.diet}`,
    `dailyBudgetPaise=${input.profile.dailyBudgetPaise}`,
    `allergies=${input.profile.allergies.join(", ") || "none"}`,
    `restrictions=${input.profile.restrictions.join(", ") || "none"}`,
  ].join("; ");
  const todaySummary = input.today
    ? `calories=${input.today.totals.calories}; proteinG=${input.today.totals.proteinG}; targetProteinG=${input.today.targets.proteinG}; spendPaise=${input.today.spendPaise}; remainingBudgetPaise=${input.today.remainingBudgetPaise}; meals=${input.today.meals.map((meal) => `${meal.mealSlot}:${meal.items.map((item) => item.name).join("+")}`).join(", ") || "none"}`
    : "no diary summary";
  try {
    const planResult = await textJson({
      systemPrompt: ASSISTANT_PLANNER_SYSTEM_PROMPT,
      userPrompt: assistantPlannerUserPrompt({
        message: input.message,
        nowIso: input.nowIso,
        profileSummary,
        todaySummary,
      }),
      schema: assistantPlanSchema,
    });
    let plan = sanitizeAssistantPlan(toAssistantPlan(planResult.data));
    if (
      (plan.intent === "recommend_food" ||
        plan.intent === "recommend_snack" ||
        plan.intent === "recommend_dineout") &&
      plan.services.length === 0
    ) {
      const fallbackService: Vertical =
        plan.intent === "recommend_snack"
          ? "instamart"
          : plan.intent === "recommend_dineout"
            ? "dineout"
            : "food";
      plan = sanitizeAssistantPlan({
        ...plan,
        services: [fallbackService],
      });
    }
    if (
      (plan.intent === "recommend_food" ||
        plan.intent === "recommend_snack" ||
        plan.intent === "recommend_dineout") &&
      !plan.query
    ) {
      plan = {
        ...plan,
        query: defaultQueryForIntent(
          plan.intent,
          plan.constraints.mealSlot,
        ),
      };
    }
    return plan;
  } catch (error) {
    if (error instanceof NimError) {
      throw new Feature3Error(
        "NIM_UNAVAILABLE",
        `NVIDIA NIM could not plan this request (${error.message}). Your saved diary is unchanged; try again shortly.`,
      );
    }
    throw new Feature3Error(
      "NIM_UNAVAILABLE",
      "The assistant planner failed. Your saved diary is unchanged; try again shortly.",
    );
  }
}

export async function runAssistantTurn(input: {
  actor: Actor;
  profile: Feature3Profile;
  today: TodaySummary | null;
  weekly: WeeklySummary;
  message: string;
}): Promise<AssistantTurnResult> {
  const parsedInput = assistantMessageInputSchema.safeParse({
    message: input.message,
  });
  if (!parsedInput.success) {
    throw new Feature3Error("VALIDATION", "Write a message between 1 and 1000 characters.");
  }
  const message = parsedInput.data.message.trim();
  const userId = input.actor.profileId;
  const threadId = await ensureThread(userId);
  await appendMessage({ userId, threadId, role: "user", content: message });

  const finish = async (result: {
    intent: AssistantIntent;
    reply: string;
    cards?: RecommendationCard[];
    notice?: string;
  }): Promise<AssistantTurnResult> => {
    const messageId = await appendMessage({
      userId,
      threadId,
      role: "assistant",
      content: result.reply,
      structured: {
        intent: result.intent,
        cards: result.cards,
        notice: result.notice,
      },
    });
    if (result.cards && result.cards.length > 0) {
      await persistRecommendations(userId, messageId, result.cards);
    }
    const messages = await loadThreadMessages(userId);
    return {
      reply: result.reply,
      cards: result.cards ?? [],
      notice: result.notice,
      intent: result.intent,
      messages,
    };
  };

  // Deterministic guardrails run before any planning or MCP call.
  if (isMedicalRequest(message)) {
    return finish({ intent: "off_topic", reply: MEDICAL_LIMIT_REPLY });
  }
  if (isObviouslyOffTopic(message)) {
    return finish({ intent: "off_topic", reply: FOOD_ONLY_REPLY });
  }

  const plan = await planTurn({
    message,
    profile: input.profile,
    today: input.today,
    nowIso: new Date().toISOString(),
  });

  if (plan.intent === "off_topic") {
    return finish({ intent: plan.intent, reply: FOOD_ONLY_REPLY });
  }
  if (plan.intent === "order_action" || plan.intent === "import_orders") {
    return finish({
      intent: plan.intent,
      reply:
        "I cannot place orders, book tables, collect payments, or import Swiggy order history in this version of NutriMate. I can still help you log meals, track your budget, and suggest live Food, Instamart, or Dineout options.",
      notice: "Ordering, booking, payments, and order-history import are intentionally not enabled.",
    });
  }
  if (plan.intent === "log_meal") {
    return finish({
      intent: plan.intent,
      reply:
        "Use the Log Meal section to describe or photograph your meal. You will see an editable preview before anything is saved.",
    });
  }
  if (plan.intent === "show_progress") {
    return finish({
      intent: plan.intent,
      reply: progressReply(input.profile, input.today),
    });
  }
  if (plan.intent === "weekly_report") {
    return finish({
      intent: plan.intent,
      reply: weeklyReply(input.weekly),
    });
  }

  if (!planRequiresMcp(plan)) {
    return finish({
      intent: plan.intent,
      reply:
        "Tell me what you would like to eat, a snack to buy, or a place to eat out, and I will use live Swiggy results.",
    });
  }

  const swiggy = await getSwiggyConnectionState();
  if (swiggy.status !== "connected") {
    const action =
      swiggy.status === "reconnect" ? "Reconnect Swiggy" : "Connect Swiggy";
    return finish({
      intent: plan.intent,
      reply: `${swiggy.message ?? "Swiggy is not connected."} ${action} to get live recommendations. No mock or invented options are shown.`,
      notice: `${action} is required for live Swiggy results.`,
    });
  }

  const allCards: RecommendationCard[] = [];
  const notices: string[] = [];
  const summaries: string[] = [];

  try {
    for (const vertical of plan.services) {
      if (vertical === "food") {
        const result = await fetchFoodRecommendations({
          actor: input.actor,
          profile: input.profile,
          today: input.today,
          query: plan.query,
          budgetPaise: plan.constraints.budgetPaise,
          diet: plan.constraints.diet,
          proteinGapG: plan.constraints.proteinGapG,
          resultLimit: plan.constraints.resultLimit,
        });
        allCards.push(...result.cards);
        if (result.notice) notices.push(result.notice);
        summaries.push(
          result.cards.length > 0
            ? `${serviceLabel(vertical)}: ${result.cards.length} live option${result.cards.length === 1 ? "" : "s"} (fetched ${formatIstTime(result.fetchedAt)} IST). Prices shown are item prices, not final payable — delivery, taxes, handling, and offers are not included unless a live cart returns them.`
            : `${serviceLabel(vertical)}: no matching live options.`,
        );
      } else if (vertical === "instamart") {
        const result = await fetchInstamartRecommendations({
          actor: input.actor,
          profile: input.profile,
          today: input.today,
          query: plan.query,
          budgetPaise: plan.constraints.budgetPaise,
          diet: plan.constraints.diet,
          proteinGapG: plan.constraints.proteinGapG,
          resultLimit: plan.constraints.resultLimit,
        });
        allCards.push(...result.cards);
        if (result.notice) notices.push(result.notice);
        summaries.push(
          result.cards.length > 0
            ? `${serviceLabel(vertical)}: ${result.cards.length} in-stock live option${result.cards.length === 1 ? "" : "s"} (fetched ${formatIstTime(result.fetchedAt)} IST). Prices shown are variant prices, not final payable — delivery, taxes, handling, and offers are not included unless a live cart returns them.`
            : `${serviceLabel(vertical)}: no in-stock matching live options.`,
        );
      } else {
        const result = await fetchDineoutRecommendations({
          actor: input.actor,
          today: input.today,
          query: plan.query,
          proteinGapG: plan.constraints.proteinGapG,
          resultLimit: plan.constraints.resultLimit,
        });
        allCards.push(...result.cards);
        if (result.notice) notices.push(result.notice);
        summaries.push(
          result.cards.length > 0
            ? `${serviceLabel(vertical)}: ${result.cards.length} live restaurant${result.cards.length === 1 ? "" : "s"} (fetched ${formatIstTime(result.fetchedAt)} IST). Only fields returned by Dineout search are shown; menus, prices, nutrition, and booking are unavailable.`
            : `${serviceLabel(vertical)}: no matching live restaurants.`,
        );
      }
    }
  } catch (error) {
    const explanation = describeMcpFailure(error);
    return finish({
      intent: plan.intent,
      reply:
        allCards.length > 0
          ? `Some services returned live results, then another failed: ${explanation}`
          : `I could not fetch live Swiggy results: ${explanation}`,
      cards: allCards,
      notice: explanation,
    });
  }

  const notice = notices.length > 0 ? notices.join(" ") : undefined;
  const reply =
    summaries.length > 0
      ? `${summaries.join(" ")}${notice ? ` ${notice}` : ""} Allergen information is not returned by live search; verify before eating or buying.`
      : "No live results were returned. Try a broader query or relax the budget.";

  return finish({
    intent: plan.intent,
    reply,
    cards: allCards,
    notice,
  });
}
