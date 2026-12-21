import { NimError, textJson } from "@/shared/nim/client";
import { formatPaise } from "@/shared/lib/money";
import {
  FOOD_ONLY_REPLY,
  MEDICAL_LIMIT_REPLY,
  isMedicalRequest,
  isNutritionInfoQuestion,
  isObviouslyOffTopic,
  sanitizeAssistantPlan,
} from "@/features/feature-3/lib/guardrails";
import {
  defaultQueryForIntent,
  planRequiresMcp,
  toAssistantPlan,
} from "@/features/feature-3/lib/intent";
import {
  evaluateComposition,
  lookupComposition,
} from "@/features/feature-3/lib/nutrition";
import type { CompositionEntry } from "@/features/feature-3/data/food-composition";
import {
  assistantPlanSchema,
  assistantMessageInputSchema,
  nutritionAnswerSchema,
} from "@/features/feature-3/lib/schemas";
import {
  ASSISTANT_PLANNER_SYSTEM_PROMPT,
  NUTRITION_QA_SYSTEM_PROMPT,
  assistantPlannerUserPrompt,
  nutritionQaUserPrompt,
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
    .insert({ user_id: userId, title: "Nutri chat" })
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
        imageUrl: card.imageUrl,
        cart: card.cart,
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

function buildContextSummaries(
  profile: Feature3Profile,
  today: TodaySummary | null,
): { profileSummary: string; todaySummary: string } {
  const profileSummary = [
    `goal=${profile.goal}`,
    `diet=${profile.diet}`,
    `dailyBudgetPaise=${profile.dailyBudgetPaise}`,
    `allergies=${profile.allergies.join(", ") || "none"}`,
    `restrictions=${profile.restrictions.join(", ") || "none"}`,
  ].join("; ");
  const todaySummary = today
    ? `calories=${today.totals.calories}; proteinG=${today.totals.proteinG}; targetProteinG=${today.targets.proteinG}; spendPaise=${today.spendPaise}; remainingBudgetPaise=${today.remainingBudgetPaise}; meals=${today.meals.map((meal) => `${meal.mealSlot}:${meal.items.map((item) => item.name).join("+")}`).join(", ") || "none"}`
    : "no diary summary";
  return { profileSummary, todaySummary };
}

function summarizeCompositionReference(entry: CompositionEntry): string {
  const units = Object.entries(entry.units)
    .map(([unit, grams]) => {
      const v = evaluateComposition(entry, grams);
      return `1 ${unit} (${grams} g) = ${v.calories} kcal, ${v.proteinG} g protein, ${v.carbsG} g carbs, ${v.fatG} g fat`;
    })
    .join("; ");
  return `${entry.name}: per 100 g = ${entry.per100.calories} kcal, ${entry.per100.proteinG} g protein, ${entry.per100.carbsG} g carbs, ${entry.per100.fatG} g fat; ${units}. Source: ${entry.source}.`;
}

function formatReferenceFallback(entry: CompositionEntry): string {
  const unitGrams = entry.units[entry.defaultUnit] ?? 100;
  const perUnit = evaluateComposition(entry, unitGrams);
  return `1 ${entry.defaultUnit} of ${entry.name.toLowerCase()} (approx. ${unitGrams} g) has about ${perUnit.proteinG} g protein, ${perUnit.calories} kcal, ${perUnit.carbsG} g carbs, and ${perUnit.fatG} g fat. Per 100 g: ${entry.per100.proteinG} g protein, ${entry.per100.calories} kcal, ${entry.per100.carbsG} g carbs, ${entry.per100.fatG} g fat. Values are approximate estimates (${entry.source}).`;
}

async function answerNutritionQuestion(input: {
  message: string;
  query: string;
  profile: Feature3Profile;
  today: TodaySummary | null;
}): Promise<string> {
  const entry =
    lookupComposition(input.message) ??
    (input.query ? lookupComposition(input.query) : null);
  const { profileSummary, todaySummary } = buildContextSummaries(
    input.profile,
    input.today,
  );
  try {
    const result = await textJson({
      systemPrompt: NUTRITION_QA_SYSTEM_PROMPT,
      userPrompt: nutritionQaUserPrompt({
        message: input.message,
        referenceSummary: entry ? summarizeCompositionReference(entry) : null,
        profileSummary,
        todaySummary,
      }),
      schema: nutritionAnswerSchema,
    });
    return result.data.answer;
  } catch (error) {
    if (entry) return formatReferenceFallback(entry);
    if (error instanceof NimError) {
      throw new Feature3Error(
        "NIM_UNAVAILABLE",
        "Nutri couldn't answer that nutrition question right now. Your saved diary is unchanged; try again shortly.",
      );
    }
    throw new Feature3Error(
      "NIM_UNAVAILABLE",
      "Nutri couldn't answer that nutrition question right now. Your saved diary is unchanged; try again shortly.",
    );
  }
}

async function planTurn(input: {
  message: string;
  profile: Feature3Profile;
  today: TodaySummary | null;
  nowIso: string;
}): Promise<AssistantPlan> {
  const { profileSummary, todaySummary } = buildContextSummaries(
    input.profile,
    input.today,
  );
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
      isNutritionInfoQuestion(input.message)
    ) {
      return sanitizeAssistantPlan({
        ...plan,
        intent: "nutrition_question",
        services: [],
        needsDiary: false,
        needsConfirmation: false,
      });
    }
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
        "Nutri couldn't understand that just now. Your saved diary is unchanged; try again shortly.",
      );
    }
    throw new Feature3Error(
      "NIM_UNAVAILABLE",
      "Nutri couldn't understand that just now. Your saved diary is unchanged; try again shortly.",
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
        "I can help you choose what to eat and add items to your Swiggy cart, but you'll check out in Swiggy yourself. I can also help with your meals, budget, and recommendations.",
      notice: "Nutri doesn't place orders, collect payment, or book tables.",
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
  if (plan.intent === "nutrition_question") {
    const reply = await answerNutritionQuestion({
      message,
      query: plan.query,
      profile: input.profile,
      today: input.today,
    });
    return finish({
      intent: plan.intent,
      reply,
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
      reply: `${swiggy.message ?? "Swiggy isn't connected."} ${action} to see current options.`,
      notice: `${action} to see current Swiggy options.`,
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
            ? `Here ${result.cards.length === 1 ? "is" : "are"} ${result.cards.length} tasty ${result.cards.length === 1 ? "option" : "options"} that fit your goals and budget:`
            : `I couldn't find any food delivery matches right now — try a broader search or slightly higher budget.`,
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
            ? `Found ${result.cards.length} quick Instamart ${result.cards.length === 1 ? "pick" : "picks"} in stock for you:`
            : `No matching Instamart items in stock right now — try a different snack or ingredient.`,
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
            ? `Here ${result.cards.length === 1 ? "is" : "are"} ${result.cards.length} great ${result.cards.length === 1 ? "spot" : "spots"} to eat out nearby:`
            : `I couldn't find matching Dineout spots right now — try another cuisine or area.`,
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
      ? summaries.join(" ")
      : "I couldn't find any matches right now. Try a broader search or slightly higher budget.";

  return finish({
    intent: plan.intent,
    reply,
    cards: allCards,
    notice,
  });
}
