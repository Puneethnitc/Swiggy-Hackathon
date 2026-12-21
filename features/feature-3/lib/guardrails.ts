import type { AssistantPlan } from "@/features/feature-3/lib/types";

export const FOOD_ONLY_REPLY =
  "I can only help with food logging, nutrition estimates, budgets, and live Swiggy Food, Instamart, or Dineout discovery. Ask me something like what to eat for dinner, healthy snacks under a budget, or where to eat out.";

export const MEDICAL_LIMIT_REPLY =
  "I can share general food and nutrition estimates, but I cannot diagnose conditions, prescribe treatment, or manage medication. Please check with a qualified health professional for medical advice.";

const FOOD_TERMS = [
  "eat",
  "eating",
  "ate",
  "food",
  "meal",
  "meals",
  "snack",
  "snacks",
  "breakfast",
  "lunch",
  "dinner",
  "protein",
  "calorie",
  "calories",
  "nutrition",
  "diet",
  "mess",
  "canteen",
  "hostel",
  "restaurant",
  "restaurants",
  "dineout",
  "dine out",
  "eat out",
  "outside",
  "swiggy",
  "instamart",
  "grocery",
  "groceries",
  "budget",
  "spend",
  "spent",
  "hungry",
  "hunger",
  "recipe",
  "healthy",
  "allergy",
  "allergic",
  "vegan",
  "vegetarian",
  "weight",
  "gym",
  "log",
  "logged",
  "menu",
  "dish",
  "dishes",
  "curd",
  "milk",
  "egg",
  "eggs",
  "rice",
  "dal",
  "roti",
  "idli",
  "sambar",
  "paneer",
];

const OFF_TOPIC_TERMS = [
  "write code",
  "javascript",
  "typescript",
  "python",
  "java",
  "c++",
  "homework",
  "assignment",
  "essay",
  "solve math",
  "equation",
  "cricket score",
  "football score",
  "movie",
  "netflix",
  "weather",
  "politics",
  "election",
  "stock market",
  "crypto",
  "bitcoin",
  "flight",
  "train ticket",
  "hotel booking",
  "translate",
  "resume",
  "cover letter",
  "dating",
  "relationship",
];

const MEDICAL_TERMS = [
  "diagnose",
  "diagnosis",
  "prescribe",
  "prescription",
  "medicine",
  "medication",
  "dosage",
  "disease",
  "cure",
  "treat my",
  "treatment for",
  "blood test",
  "doctor",
];

export function isMedicalRequest(message: string): boolean {
  const lower = message.toLowerCase();
  return MEDICAL_TERMS.some((term) => lower.includes(term));
}

export function isObviouslyOffTopic(message: string): boolean {
  const lower = message.toLowerCase();
  if (isMedicalRequest(lower)) return false; // handled with a specific limitation reply
  const hasFoodTerm = FOOD_TERMS.some((term) => lower.includes(term));
  if (hasFoodTerm) return false;
  return OFF_TOPIC_TERMS.some((term) => lower.includes(term));
}

const RECOMMENDATION_REQUEST_RE =
  /\b(recommend|suggest|find|order|buy|delivery|deliver|swiggy|instamart|dineout|dine out|eat out|restaurant|restaurants|cafe|place to eat|places to eat|options?|dishes|meals? under|snacks? under|what should i eat|where (?:can|should) i eat|under\s*(?:₹|rs\.?|inr|\d)|budget|menu)\b/i;

const PERSONAL_PROGRESS_RE =
  /\b(logged|remaining|left today|today'?s|this week|weekly|so far|how am i doing|my progress|my target|my goal|my budget|my diary|my intake|my spend|did i eat|have i eaten|have i logged)\b/i;

const NUTRITION_QUESTION_RE =
  /\b(how (?:much|mush|many)|what(?:'s| is| are)|tell me|check|give me)\b.*\b(protein|calorie|calories|kcal|carb|carbs|carbohydrate|fat|fats|macro|macros|fiber|fibre|nutrition|nutritional|nutrient|nutrients|sugar)\b|\b(protein|calorie|calories|kcal|carb|carbs|fat|fats|macro|macros|nutrition|nutritional)\s+(?:in|of|for|content)\b/i;

export function isNutritionInfoQuestion(message: string): boolean {
  const trimmed = message.trim();
  if (!trimmed) return false;
  if (isMedicalRequest(trimmed) || isObviouslyOffTopic(trimmed)) return false;
  if (RECOMMENDATION_REQUEST_RE.test(trimmed)) return false;
  if (PERSONAL_PROGRESS_RE.test(trimmed)) return false;
  return NUTRITION_QUESTION_RE.test(trimmed);
}

/**
 * Hard guardrail: off-topic plans never carry services, MCP work, or mutations.
 */
export function sanitizeAssistantPlan(plan: AssistantPlan): AssistantPlan {
  if (plan.intent === "off_topic") {
    return {
      ...plan,
      services: [],
      query: "",
      needsDiary: false,
      needsConfirmation: false,
    };
  }
  if (plan.intent === "nutrition_question") {
    return {
      ...plan,
      services: [],
      needsDiary: false,
      needsConfirmation: false,
    };
  }
  if (plan.intent === "order_action" || plan.intent === "import_orders") {
    return { ...plan, services: [], needsConfirmation: true };
  }
  if (plan.intent === "show_progress" || plan.intent === "weekly_report") {
    return { ...plan, services: [], needsConfirmation: false };
  }
  if (plan.intent === "log_meal") {
    return { ...plan, services: [], needsConfirmation: true };
  }
  return {
    ...plan,
    services: plan.services.filter((service) =>
      ["food", "instamart", "dineout"].includes(service),
    ),
  };
}

export function allergenWarningFor(vertical: "food" | "instamart" | "dineout"): string {
  if (vertical === "instamart") {
    return "Allergen information unavailable — verify the packaging before buying.";
  }
  return "Allergen information unavailable — verify with the restaurant.";
}
