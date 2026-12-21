import type {
  AssistantIntent,
  AssistantPlan,
  MealSlot,
  Vertical,
} from "@/features/feature-3/lib/types";
import type { AssistantPlanOutput } from "@/features/feature-3/lib/schemas";

const allowedServices: Vertical[] = ["food", "instamart", "dineout"];

export function toAssistantPlan(output: AssistantPlanOutput): AssistantPlan {
  return {
    intent: output.intent,
    services: Array.from(new Set(output.services)).filter((service) =>
      allowedServices.includes(service),
    ),
    query: output.query.trim(),
    constraints: {
      budgetPaise: output.constraints.budgetPaise,
      diet: output.constraints.diet,
      proteinGapG: output.constraints.proteinGapG,
      mealSlot: output.constraints.mealSlot,
      useLocation: output.constraints.useLocation,
      resultLimit: 3,
    },
    needsDiary: output.needsDiary,
    needsConfirmation: output.needsConfirmation,
  };
}

export function planRequiresMcp(plan: AssistantPlan): boolean {
  if (plan.intent === "off_topic" || plan.intent === "nutrition_question") {
    return false;
  }
  if (
    plan.intent === "recommend_food" ||
    plan.intent === "recommend_snack" ||
    plan.intent === "recommend_dineout"
  ) {
    return plan.services.length > 0;
  }
  if (plan.intent === "order_action" || plan.intent === "import_orders") {
    return false;
  }
  return false;
}

export function defaultQueryForIntent(
  intent: AssistantIntent,
  mealSlot: MealSlot | null,
): string {
  if (intent === "recommend_snack") return "healthy snacks";
  if (intent === "recommend_dineout") return "restaurants";
  if (intent === "recommend_food") {
    return mealSlot ? `${mealSlot} food` : "healthy meal";
  }
  return "";
}


