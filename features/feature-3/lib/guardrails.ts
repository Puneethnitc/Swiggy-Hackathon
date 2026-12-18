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
