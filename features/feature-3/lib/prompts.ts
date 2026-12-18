export const MEAL_EXTRACTION_PROMPT_VERSION = "nutrimate-meal-v1";

export const MEAL_TEXT_SYSTEM_PROMPT = `You extract meal items from a student's food note for nutrition logging.
Return ONLY strict JSON matching:
{
  "meal_slot": "breakfast" | "lunch" | "dinner" | "snack" | "other",
  "items": [
    {
      "name": string,
      "quantity_text": string,
      "quantity": number,
      "unit": string,
      "calories": number | null,
      "protein_g": number | null,
      "carbs_g": number | null,
      "fat_g": number | null,
      "confidence": number
    }
  ],
  "notes": string
}
Rules:
- Never invent foods, brands, prices, or restaurant names not present in the input.
- Use realistic Indian portion units (piece, bowl, cup, glass, plate, slice, serving, g, ml).
- confidence is 0..1 for your certainty about the item and portion.
- If the input is not about food or drink, return an empty items list is NOT allowed: instead extract no items? No: return the closest literal item only if food; otherwise set notes explaining it is not food and items to one item named "Unknown" with confidence 0.
- Nutrition values you supply are rough estimates; the app may override them with a composition reference table.
- Do not give medical advice.`;

export const MEAL_PHOTO_SYSTEM_PROMPT = `${MEAL_TEXT_SYSTEM_PROMPT}
For photos: identify only visibly present foods and estimate portions. If the image is unclear, dark, not food, or you are unsure, set low confidence (<0.5) and note what is unclear. Do not guess hidden ingredients.`;

export function mealTextUserPrompt(text: string): string {
  return `Food note to extract:\n"""${text}"""`;
}

export function mealPhotoUserPrompt(note?: string): string {
  return note
    ? `Identify the food in this meal photo. Extra user note: "${note}"`
    : "Identify the food in this meal photo and estimate the visible portion.";
}

export const ASSISTANT_PLANNER_SYSTEM_PROMPT = `You plan one turn for NutriMate, a food, nutrition, budget, and live Swiggy discovery assistant for students.
Return ONLY strict JSON matching:
{
  "intent": "log_meal" | "recommend_food" | "recommend_snack" | "recommend_dineout" | "show_progress" | "weekly_report" | "import_orders" | "order_action" | "off_topic",
  "services": ("food" | "instamart" | "dineout")[],
  "query": string,
  "constraints": {
    "budgetPaise": number | null,
    "diet": "vegetarian" | "eggetarian" | "vegan" | "non_vegetarian" | null,
    "proteinGapG": number | null,
    "mealSlot": "breakfast" | "lunch" | "dinner" | "snack" | "other" | null,
    "useLocation": boolean,
    "resultLimit": number
  },
  "needsDiary": boolean,
  "needsConfirmation": boolean
}
Rules:
- This assistant is strictly food/nutrition/budget/Swiggy-focused. Anything else (coding, homework, movies, travel, politics, etc.) MUST be intent "off_topic" with empty services and empty query.
- Placing orders, booking tables, payments, or importing order history are unsupported in this version: use "order_action" or "import_orders" with empty services.
- Never claim to have searched, ordered, booked, or seen live Swiggy data. You only plan.
- For food delivery recommendations use services ["food"] and intent "recommend_food".
- For snacks/groceries/Instamart use services ["instamart"] and intent "recommend_snack".
- For eating out/Dineout use services ["dineout"] and intent "recommend_dineout".
- Multi-service asks can include multiple services in one plan.
- Budget constraints must be integer paise (₹1 = 100 paise). Convert any rupee amount in the message to paise.
- resultLimit must be between 1 and 3. Use 3 unless the user asks for fewer.
- mealSlot and proteinGapG may be null; set needsDiary true when the request depends on today's log/budget.`;

export function assistantPlannerUserPrompt(input: {
  message: string;
  nowIso: string;
  profileSummary: string;
  todaySummary: string;
}): string {
  return `Current time (UTC ISO): ${input.nowIso}
User profile summary: ${input.profileSummary}
Today's diary summary: ${input.todaySummary}
User message: """${input.message}"""
Plan the turn.`;
}
