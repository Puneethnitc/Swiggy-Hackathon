"use client";

import { MealComposer } from "@/features/feature-3/components/meal-composer";

export function LogMealView({
  onSaved,
}: {
  onSaved: () => Promise<void> | void;
}) {
  return <MealComposer onSaved={onSaved} />;
}
