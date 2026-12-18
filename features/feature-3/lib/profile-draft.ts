import type {
  Feature3Profile,
  ProfileDraft,
} from "@/features/feature-3/lib/types";

export const DEFAULT_PROFILE_DRAFT: ProfileDraft = {
  age: null,
  heightCm: null,
  weightKg: null,
  sex: "unspecified",
  diet: "vegetarian",
  allergies: [],
  restrictions: [],
  goal: "maintain",
  activityLevel: "moderate",
  messAvailable: true,
  dailyBudgetPaise: 15000,
  monthlyBudgetPaise: 450000,
  healthDataConsent: false,
  notificationOptIn: false,
  orderHistoryImportOptIn: false,
  photoStorageOptIn: false,
  quietHoursStart: 22,
  quietHoursEnd: 7,
  dailyNotificationCap: 3,
  overrideCalories: null,
  overrideProteinG: null,
};

export function draftFromProfile(profile: Feature3Profile): ProfileDraft {
  return {
    age: profile.age,
    heightCm: profile.heightCm,
    weightKg: profile.weightKg,
    sex: profile.sex,
    diet: profile.diet,
    allergies: profile.allergies,
    restrictions: profile.restrictions,
    goal: profile.goal,
    activityLevel: profile.activityLevel,
    messAvailable: profile.messAvailable,
    dailyBudgetPaise: profile.dailyBudgetPaise,
    monthlyBudgetPaise: profile.monthlyBudgetPaise,
    healthDataConsent: profile.healthDataConsent,
    notificationOptIn: profile.notificationOptIn,
    orderHistoryImportOptIn: profile.orderHistoryImportOptIn,
    photoStorageOptIn: profile.photoStorageOptIn,
    quietHoursStart: profile.quietHoursStart,
    quietHoursEnd: profile.quietHoursEnd,
    dailyNotificationCap: profile.dailyNotificationCap,
    overrideCalories:
      profile.targetsSource === "user_override"
        ? profile.targetCalories
        : null,
    overrideProteinG:
      profile.targetsSource === "user_override" ? profile.targetProteinG : null,
  };
}
