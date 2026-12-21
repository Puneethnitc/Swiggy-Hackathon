import { z } from "zod";

const dietSchema = z.enum([
  "vegetarian",
  "eggetarian",
  "vegan",
  "non_vegetarian",
]);
const goalSchema = z.enum([
  "lose_fat",
  "maintain",
  "gain_muscle",
  "general_health",
]);
const activitySchema = z.enum([
  "sedentary",
  "light",
  "moderate",
  "active",
  "very_active",
]);
const mealSlotSchema = z.enum(["breakfast", "lunch", "dinner", "snack", "other"]);
const verticalSchema = z.enum(["food", "instamart", "dineout"]);
const nutritionSourceSchema = z.enum([
  "reference_estimate",
  "ai_estimate",
  "label_data",
  "user_entered",
]);

const boundedString = (max: number) => z.string().trim().max(max);

export const extractedItemSchema = z
  .object({
    name: boundedString(120).min(1),
    quantity_text: boundedString(80).default("1 serving"),
    quantity: z.number().min(0.1).max(100).default(1),
    unit: boundedString(40).default("serving"),
    calories: z.number().min(0).max(5000).nullable().optional(),
    protein_g: z.number().min(0).max(400).nullable().optional(),
    carbs_g: z.number().min(0).max(800).nullable().optional(),
    fat_g: z.number().min(0).max(400).nullable().optional(),
    confidence: z.number().min(0).max(1).nullable().optional(),
  })
  .strict();

export const mealExtractionSchema = z
  .object({
    meal_slot: mealSlotSchema.default("other"),
    items: z.array(extractedItemSchema).min(1).max(20),
    notes: boundedString(500).optional(),
  })
  .strict();

export type MealExtraction = z.infer<typeof mealExtractionSchema>;

export const assistantPlanSchema = z
  .object({
    intent: z.enum([
      "log_meal",
      "nutrition_question",
      "recommend_food",
      "recommend_snack",
      "recommend_dineout",
      "show_progress",
      "weekly_report",
      "import_orders",
      "order_action",
      "off_topic",
    ]),
    services: z.array(verticalSchema).max(3).default([]),
    query: boundedString(160).default(""),
    constraints: z
      .object({
        budgetPaise: z.number().int().min(0).max(1_000_000).nullable().default(null),
        diet: dietSchema.nullable().default(null),
        proteinGapG: z.number().min(0).max(400).nullable().default(null),
        mealSlot: mealSlotSchema.nullable().default(null),
        useLocation: z.boolean().default(true),
        resultLimit: z.number().int().min(1).max(5).default(3),
      })
      .strict()
      .default({
        budgetPaise: null,
        diet: null,
        proteinGapG: null,
        mealSlot: null,
        useLocation: true,
        resultLimit: 3,
      }),
    needsDiary: z.boolean().default(false),
    needsConfirmation: z.boolean().default(false),
  })
  .strict();

export type AssistantPlanOutput = z.infer<typeof assistantPlanSchema>;

export const nutritionAnswerSchema = z
  .object({
    answer: boundedString(1000).min(1),
  })
  .strict();

export const profileInputSchema = z
  .object({
    age: z.number().int().min(10).max(120).nullable(),
    heightCm: z.number().min(80).max(250).nullable(),
    weightKg: z.number().min(25).max(350).nullable(),
    sex: z.enum(["female", "male", "unspecified"]),
    diet: dietSchema,
    allergies: z.array(boundedString(60).min(1)).max(20),
    restrictions: z.array(boundedString(60).min(1)).max(20),
    goal: goalSchema,
    activityLevel: activitySchema,
    messAvailable: z.boolean(),
    dailyBudgetPaise: z.number().int().min(0).max(100_000_000),
    monthlyBudgetPaise: z.number().int().min(0).max(1_000_000_000),
    healthDataConsent: z.boolean(),
    notificationOptIn: z.boolean(),
    orderHistoryImportOptIn: z.boolean(),
    photoStorageOptIn: z.boolean(),
    quietHoursStart: z.number().int().min(0).max(23),
    quietHoursEnd: z.number().int().min(0).max(23),
    dailyNotificationCap: z.number().int().min(0).max(20),
    overrideCalories: z.number().int().min(800).max(6000).nullable(),
    overrideProteinG: z.number().min(20).max(400).nullable(),
  })
  .superRefine((value, ctx) => {
    if (!value.healthDataConsent) {
      ctx.addIssue({
        code: "custom",
        path: ["healthDataConsent"],
        message: "Explicit health-data consent is required before saving.",
      });
    }
    if (value.orderHistoryImportOptIn) {
      ctx.addIssue({
        code: "custom",
        path: ["orderHistoryImportOptIn"],
        message: "Order-history import is not enabled in this version.",
      });
    }
    if (value.dailyBudgetPaise > value.monthlyBudgetPaise) {
      ctx.addIssue({
        code: "custom",
        path: ["dailyBudgetPaise"],
        message: "Daily budget cannot be greater than the monthly budget.",
      });
    }
  });

export type ProfileInput = z.infer<typeof profileInputSchema>;

export const mealItemInputSchema = z.object({
  name: boundedString(120).min(1),
  quantityText: boundedString(80).min(1),
  quantity: z.number().min(0.1).max(100),
  unit: boundedString(40).min(1),
  calories: z.number().min(0).max(5000),
  proteinG: z.number().min(0).max(400),
  carbsG: z.number().min(0).max(800),
  fatG: z.number().min(0).max(400),
  compositionKey: boundedString(80).nullable(),
  nutritionSource: nutritionSourceSchema,
  confidence: z.number().min(0).max(1).nullable(),
  pricePaise: z.number().int().min(0).max(10_000_000),
});

export const saveMealInputSchema = z.object({
  consumedAt: z.string().datetime().optional(),
  mealSlot: mealSlotSchema,
  source: z.enum(["photo", "text", "manual"]),
  inputText: boundedString(2000).nullable().optional(),
  imageSha256: z
    .string()
    .regex(/^[a-f0-9]{64}$/i)
    .nullable()
    .optional(),
  isMessMeal: z.boolean().default(false),
  spendPaise: z.number().int().min(0).max(10_000_000),
  items: z.array(mealItemInputSchema).min(1).max(30),
});

export type SaveMealInput = z.infer<typeof saveMealInputSchema>;

export const parseTextInputSchema = z.object({
  text: boundedString(1000).min(2),
});

export const parsePhotoInputSchema = z.object({
  imageDataUrl: z
    .string()
    .min(40)
    .max(800_000)
    .refine(
      (value) =>
        /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value),
      "Upload a JPEG, PNG, or WebP image.",
    ),
});

export const assistantMessageInputSchema = z.object({
  message: boundedString(1000).min(1),
});

export const notificationIdSchema = z.object({ id: z.string().uuid() });
