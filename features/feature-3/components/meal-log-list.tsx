"use client";

import { useState } from "react";
import { formatPaise } from "@/shared/lib/money";
import { Card } from "@/shared/ui/primitives/card";
import { formatIstTime } from "@/features/feature-3/lib/dates";
import { nutritionSourceLabel } from "@/features/feature-3/lib/nutrition";
import type { MealLog } from "@/features/feature-3/lib/types";
import { deleteMeal } from "@/features/feature-3/server/actions";

export function MealLogList({
  meals,
  onChanged,
  emptyTitle = "No meals logged yet",
  emptyDescription = "Log a meal from text, a photo, or manual entry to start your diary.",
}: {
  meals: MealLog[];
  onChanged: () => Promise<void> | void;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete(meal: MealLog) {
    setError(null);
    const confirmed = window.confirm(
      `Delete this ${meal.mealSlot} meal and its items? This cannot be undone.`,
    );
    if (!confirmed) return;
    setDeletingId(meal.id);
    try {
      const result = await deleteMeal({ id: meal.id });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      await onChanged();
    } finally {
      setDeletingId(null);
    }
  }

  if (meals.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-border bg-surface-raised p-6 text-center">
        <p className="text-sm font-semibold">{emptyTitle}</p>
        <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted">
          {emptyDescription}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      {meals.map((meal) => (
        <Card key={meal.id} className="min-w-0 p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-pill bg-primary-soft px-2 py-0.5 text-[11px] font-semibold capitalize text-primary-strong">
                  {meal.mealSlot}
                </span>
                <span className="text-xs text-muted">
                  {formatIstTime(meal.consumedAt)} IST
                </span>
                {meal.isMessMeal ? (
                  <span className="rounded-pill bg-mint-soft px-2 py-0.5 text-[10px] font-semibold text-mint">
                    Mess meal
                  </span>
                ) : null}
                <span
                  className={`rounded-pill px-2 py-0.5 text-[10px] font-semibold ${
                    meal.estimationQuality === "low"
                      ? "bg-warning/15 text-warning"
                      : meal.estimationQuality === "high"
                        ? "bg-mint-soft text-mint"
                        : "bg-surface text-muted"
                  }`}
                >
                  {meal.estimationQuality === "high"
                    ? "High confidence"
                    : meal.estimationQuality === "medium"
                      ? "Medium confidence"
                      : "Low confidence"}
                </span>
              </div>
              <p className="mt-2 break-words text-xs text-muted">
                {meal.items.map((item) => item.name).join(", ") || "Meal"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleDelete(meal)}
              disabled={deletingId === meal.id}
              className="shrink-0 text-xs font-semibold text-danger disabled:opacity-60"
            >
              {deletingId === meal.id ? "Deleting…" : "Delete"}
            </button>
          </div>

          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium">
            <span>{meal.calories} kcal</span>
            <span>{meal.proteinG} g protein</span>
            <span>{meal.carbsG} g carbs</span>
            <span>{meal.fatG} g fat</span>
            <span>{formatPaise(meal.spendPaise)} logged spend</span>
          </div>

          {meal.items.length > 0 ? (
            <ul className="mt-3 space-y-1.5 rounded-xl bg-surface p-2.5 text-xs">
              {meal.items.map((item, index) => (
                <li
                  key={item.id ?? index}
                  className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5"
                >
                  <span className="min-w-0 break-words font-medium">
                    {item.name}{" "}
                    <span className="font-normal text-muted">
                      · {item.quantityText}
                    </span>
                  </span>
                  <span className="text-muted">
                    {item.calories} kcal · {item.proteinG} g P ·{" "}
                    {nutritionSourceLabel(item.nutritionSource)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </Card>
      ))}
    </div>
  );
}
