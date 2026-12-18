import type {
  ActivityLevel,
  Goal,
  ProfileDraft,
  Sex,
  Targets,
} from "@/features/feature-3/lib/types";

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const GENERIC_TARGET = {
  calories: 2000,
  proteinG: 60,
  carbsG: 260,
  fatG: 55,
};

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * Deterministic, conservative estimated targets. Never a medical prescription.
 * Incomplete body data or under-18 users receive a clearly labeled generic
 * student target instead of invented precision or calorie deficits.
 */
export function calculateTargets(
  draft: Pick<
    ProfileDraft,
    | "age"
    | "heightCm"
    | "weightKg"
    | "sex"
    | "goal"
    | "activityLevel"
    | "overrideCalories"
    | "overrideProteinG"
  >,
): Targets {
  const missingInfo: string[] = [];
  if (draft.age === null) missingInfo.push("age");
  if (draft.heightCm === null) missingInfo.push("height");
  if (draft.weightKg === null) missingInfo.push("weight");
  if (draft.sex === "unspecified") missingInfo.push("sex");

  const notes = [
    "Estimated with a general equation, not medical advice.",
  ];

  if (draft.overrideCalories !== null || draft.overrideProteinG !== null) {
    const calories = Math.max(
      800,
      Math.round(draft.overrideCalories ?? GENERIC_TARGET.calories),
    );
    const proteinG = Math.max(
      20,
      roundTo(draft.overrideProteinG ?? GENERIC_TARGET.proteinG, 1),
    );
    const fatG = round1((calories * 0.25) / 9);
    const carbsG = Math.max(
      0,
      round1((calories - proteinG * 4 - fatG * 9) / 4),
    );
    return {
      calories,
      proteinG,
      carbsG,
      fatG,
      source: "user_override",
      notes: [
        "Targets include your manual override. Estimated, not medical advice.",
      ],
      missingInfo,
    };
  }

  const ageKnown = draft.age !== null;
  const under18 = ageKnown && draft.age! < 18;
  const hasBody =
    draft.age !== null &&
    draft.heightCm !== null &&
    draft.weightKg !== null &&
    draft.sex !== "unspecified";

  if (!hasBody || under18) {
    if (under18) {
      notes.push(
        "For users under 18, NutriMate shows general healthy-eating guidance instead of calorie-deficit targets.",
      );
    } else {
      notes.push(
        `Using a generic student target because ${missingInfo.join(", ")} is missing.`,
      );
    }
    return {
      ...GENERIC_TARGET,
      source: "estimated",
      notes,
      missingInfo,
    };
  }

  const sex: Exclude<Sex, "unspecified"> = draft.sex === "female" ? "female" : "male";
  const bmr =
    10 * draft.weightKg! +
    6.25 * draft.heightCm! -
    5 * draft.age! +
    (sex === "male" ? 5 : -161);
  const activityFactor = ACTIVITY_FACTORS[draft.activityLevel];
  const tdee = bmr * activityFactor;

  let calories = tdee;
  if (draft.goal === "lose_fat") {
    // Conservative deficit: max 10% or 350 kcal, with a simple floor.
    const deficit = Math.min(tdee * 0.1, 350);
    const floor = sex === "female" ? 1200 : 1500;
    calories = Math.max(floor, tdee - deficit);
    notes.push("Conservative fat-loss adjustment (no aggressive deficit).");
  } else if (draft.goal === "gain_muscle") {
    calories = tdee + Math.min(tdee * 0.1, 400);
    notes.push("Conservative muscle-gain surplus.");
  } else if (draft.goal === "general_health") {
    notes.push("General healthy-eating maintenance estimate.");
  }

  let proteinPerKg = 0.9;
  if (draft.goal === "gain_muscle") proteinPerKg = 1.6;
  else if (draft.goal === "lose_fat") proteinPerKg = 1.4;
  else if (draft.goal === "maintain") proteinPerKg = 1.0;

  const roundedCalories = Math.round(calories / 10) * 10;
  const proteinG = roundTo(
    Math.min(draft.weightKg! * proteinPerKg, draft.weightKg! * 2),
    5,
  );
  const fatG = round1((roundedCalories * 0.25) / 9);
  const carbsG = Math.max(
    0,
    round1((roundedCalories - proteinG * 4 - fatG * 9) / 4),
  );

  return {
    calories: roundedCalories,
    proteinG,
    carbsG,
    fatG,
    source: "estimated",
    notes,
    missingInfo: [],
  };
}

export const goalLabels: Record<Goal, string> = {
  lose_fat: "Lose fat (conservative)",
  maintain: "Maintain",
  gain_muscle: "Gain muscle",
  general_health: "General health",
};

export const activityLabels: Record<ActivityLevel, string> = {
  sedentary: "Sedentary",
  light: "Light",
  moderate: "Moderate",
  active: "Active",
  very_active: "Very active",
};
