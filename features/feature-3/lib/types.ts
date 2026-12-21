export type Sex = "female" | "male" | "unspecified";
export type Diet = "vegetarian" | "eggetarian" | "vegan" | "non_vegetarian";
export type Goal = "lose_fat" | "maintain" | "gain_muscle" | "general_health";
export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very_active";
export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack" | "other";
export type MealSource = "photo" | "text" | "swiggy_order" | "manual";
export type EstimationQuality = "high" | "medium" | "low";
export type NutritionSource =
  | "reference_estimate"
  | "ai_estimate"
  | "label_data"
  | "user_entered";
export type Vertical = "food" | "instamart" | "dineout";

export interface Actor {
  profileId: string;
  campusId: string;
  campusName: string;
  displayName: string;
  email: string;
  campusLat: number;
  campusLng: number;
}

export interface NutritionValues {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface Targets extends NutritionValues {
  source: "estimated" | "user_override";
  notes: string[];
  missingInfo: string[];
}

export interface Feature3Profile {
  userId: string;
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  sex: Sex;
  diet: Diet;
  allergies: string[];
  restrictions: string[];
  goal: Goal;
  activityLevel: ActivityLevel;
  messAvailable: boolean;
  dailyBudgetPaise: number;
  monthlyBudgetPaise: number;
  targetCalories: number;
  targetProteinG: number;
  targetCarbsG: number;
  targetFatG: number;
  targetsSource: "estimated" | "user_override";
  targetsUpdatedAt: string | null;
  healthDataConsent: boolean;
  notificationOptIn: boolean;
  orderHistoryImportOptIn: boolean;
  photoStorageOptIn: boolean;
  quietHoursStart: number;
  quietHoursEnd: number;
  dailyNotificationCap: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileDraft {
  age: number | null;
  heightCm: number | null;
  weightKg: number | null;
  sex: Sex;
  diet: Diet;
  allergies: string[];
  restrictions: string[];
  goal: Goal;
  activityLevel: ActivityLevel;
  messAvailable: boolean;
  dailyBudgetPaise: number;
  monthlyBudgetPaise: number;
  healthDataConsent: boolean;
  notificationOptIn: boolean;
  orderHistoryImportOptIn: boolean;
  photoStorageOptIn: boolean;
  quietHoursStart: number;
  quietHoursEnd: number;
  dailyNotificationCap: number;
  overrideCalories: number | null;
  overrideProteinG: number | null;
}

export interface MealItem extends NutritionValues {
  id?: string;
  name: string;
  quantityText: string;
  quantity: number;
  unit: string;
  compositionKey: string | null;
  nutritionSource: NutritionSource;
  confidence: number | null;
  pricePaise: number;
}

export interface MealLog extends NutritionValues {
  id: string;
  consumedAt: string;
  mealSlot: MealSlot;
  source: MealSource;
  inputText: string | null;
  imageSha256: string | null;
  isMessMeal: boolean;
  spendPaise: number;
  estimationQuality: EstimationQuality;
  items: MealItem[];
}

export interface TodaySummary {
  date: string;
  meals: MealLog[];
  totals: NutritionValues;
  spendPaise: number;
  dailyBudgetPaise: number;
  remainingBudgetPaise: number;
  monthlySpendPaise: number;
  monthlyBudgetPaise: number;
  remainingMonthlyBudgetPaise: number;
  targets: Targets;
}

export interface DayHistory {
  date: string;
  meals: MealLog[];
  totals: NutritionValues;
  spendPaise: number;
  mealSlots: MealSlot[];
}

export interface WeeklySummary {
  days: DayHistory[];
  totalCalories: number;
  totalProteinG: number;
  totalSpendPaise: number;
  daysLogged: number;
  breakfastDays: number;
  skippedBreakfastDays: number;
  avgProteinG: number;
}

export type SwiggyStatus = "connected" | "connect" | "reconnect" | "config-error";

export interface SwiggyConnectionState {
  status: SwiggyStatus;
  message?: string;
}

export interface RuntimeCheck {
  ok: boolean;
  missing: string[];
  message: string;
}

export type AssistantIntent =
  | "log_meal"
  | "nutrition_question"
  | "recommend_food"
  | "recommend_snack"
  | "recommend_dineout"
  | "show_progress"
  | "weekly_report"
  | "import_orders"
  | "order_action"
  | "off_topic";

export interface AssistantConstraints {
  budgetPaise: number | null;
  diet: Diet | null;
  proteinGapG: number | null;
  mealSlot: MealSlot | null;
  useLocation: boolean;
  resultLimit: number;
}

export interface AssistantPlan {
  intent: AssistantIntent;
  services: Vertical[];
  query: string;
  constraints: AssistantConstraints;
  needsDiary: boolean;
  needsConfirmation: boolean;
}

export interface NutritionEstimate {
  calories?: number;
  proteinG?: number;
  carbsG?: number;
  fatG?: number;
  source: NutritionSource | "unavailable";
  note: string;
}

export interface RecommendationCartRef {
  restaurantId?: string;
  menuItemId?: string;
  spinId?: string;
  skuId?: string;
}

export interface CartAddResult {
  vertical: "food" | "instamart";
  addedName: string;
  targetQuantity: number;
  totalItems: number;
  restaurantName?: string;
  itemTotalPaise: number;
  deliveryFeePaise: number;
  totalPaise: number;
  verifiedAt: string;
}

export interface RecommendationCard {
  id: string;
  vertical: Vertical;
  name: string;
  restaurantName?: string;
  pricePaise?: number;
  priceBasis: "item_price" | "variant_price" | "not_returned";
  variantLabel?: string;
  inStock?: boolean;
  etaMinutes?: number;
  rating?: number;
  isVeg?: boolean;
  imageUrl?: string;
  description?: string;
  areaName?: string;
  cuisines?: string[];
  distanceKm?: number;
  cart?: RecommendationCartRef;
  why: string[];
  fetchedAt: string;
  nutritionEstimate: NutritionEstimate;
  allergenWarning: string;
  live: true;
  score?: number;
}

export interface MealPreview {
  source: "text" | "photo" | "manual";
  mealSlot: MealSlot;
  inputText: string | null;
  imageSha256: string | null;
  items: MealItem[];
  notes?: string;
  promptVersion: string;
  lowConfidence: boolean;
}

export interface AssistantMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  cards?: RecommendationCard[];
  notice?: string;
  createdAt: string;
}

export interface AssistantTurnResult {
  reply: string;
  cards: RecommendationCard[];
  notice?: string;
  intent: AssistantIntent;
  messages: AssistantMessage[];
}

export interface NotificationItem {
  id: string;
  dedupeKey: string;
  kind: string;
  title: string;
  body: string;
  status: "unread" | "read" | "dismissed";
  createdAt: string;
  readAt: string | null;
}

export type ErrorCode =
  | "CONFIG_ERROR"
  | "NO_CAMPUS_PASS"
  | "NO_PROFILE"
  | "VALIDATION"
  | "NIM_UNAVAILABLE"
  | "MCP_AUTH"
  | "MCP_RATE_LIMITED"
  | "MCP_TIMEOUT"
  | "MCP_UNAVAILABLE"
  | "MCP_TOOL_ERROR"
  | "NOT_FOUND"
  | "UNSUPPORTED"
  | "ERROR";

export type ActionResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: ErrorCode; error: string };

export type NutriState =
  | { status: "config-error"; missing: string[]; message: string }
  | { status: "campus-required" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      actor: Actor;
      profile: Feature3Profile | null;
      swiggy: SwiggyConnectionState;
      today: TodaySummary | null;
      weekly: WeeklySummary;
      history: DayHistory[];
      notifications: NotificationItem[];
      thread: AssistantMessage[];
    };
