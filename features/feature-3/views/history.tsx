"use client";

import { useState } from "react";
import { formatPaise } from "@/shared/lib/money";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import {
  formatIstDateLabel,
  formatIstTime,
  istDateKey,
} from "@/features/feature-3/lib/dates";
import type { NutriMateState } from "@/features/feature-3/lib/types";
import { MealLogList } from "@/features/feature-3/components/meal-log-list";
import { exportNutriMateData } from "@/features/feature-3/server/actions";

type ReadyState = Extract<NutriMateState, { status: "ready" }>;

export function HistoryView({
  state,
  onRefresh,
}: {
  state: ReadyState;
  onRefresh: () => Promise<void>;
}) {
  const { weekly, history } = state;
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const todayKey = istDateKey(new Date().toISOString());
  const maxCalories = Math.max(
    1,
    ...weekly.days.map((day) => day.totals.calories),
  );
  const daysWithMeals = history.filter((day) => day.meals.length > 0);

  async function handleExport() {
    setError(null);
    setExporting(true);
    try {
      const result = await exportNutriMateData();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const blob = new Blob([result.data.json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `nutrimate-export-${todayKey}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Weekly history
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            Last 7 days in IST · estimates from your logged meals
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void handleExport()}
          disabled={exporting}
        >
          {exporting ? "Preparing…" : "Export JSON"}
        </Button>
      </div>

      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Days logged", `${weekly.daysLogged} / 7`],
          ["Avg protein", `${weekly.avgProteinG} g`],
          ["Logged spend", formatPaise(weekly.totalSpendPaise)],
          ["Breakfast days", `${weekly.breakfastDays}`],
        ].map(([label, value]) => (
          <Card key={label} className="p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              {label}
            </p>
            <p className="mt-1 truncate text-lg font-semibold">{value}</p>
          </Card>
        ))}
      </div>

      <Card className="p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Calories by day</h2>
          <span className="text-xs text-muted">
            {weekly.totalCalories} kcal total
          </span>
        </div>
        <div className="mt-3 space-y-2">
          {weekly.days.map((day) => {
            const pct =
              day.totals.calories > 0
                ? Math.max(2, Math.round((day.totals.calories / maxCalories) * 100))
                : 0;
            return (
              <div key={day.date} className="flex items-center gap-2 text-xs">
                <span className="w-14 shrink-0 text-muted">
                  {formatIstDateLabel(day.date)}
                </span>
                <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-pill bg-surface">
                  <div
                    className="h-full rounded-pill bg-primary"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-20 shrink-0 text-right font-medium">
                  {day.totals.calories} kcal
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-[11px] leading-relaxed text-muted">
          Breakfast logged on {weekly.breakfastDays} day
          {weekly.breakfastDays === 1 ? "" : "s"} ·{" "}
          {weekly.skippedBreakfastDays} logged past day
          {weekly.skippedBreakfastDays === 1 ? "" : "s"} without breakfast.
          Missed days mean no food was logged.
        </p>
      </Card>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Meal log · last 14 days</h2>
        {daysWithMeals.length === 0 ? (
          <div className="rounded-card border border-dashed border-border bg-surface-raised p-6 text-center">
            <p className="text-sm font-semibold">No saved meals yet</p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted">
              Logged meals will appear here grouped by IST day. Your saved data
              remains readable even if live AI services are down.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {daysWithMeals.map((day) => (
              <div key={day.date} className="space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold">
                    {formatIstDateLabel(day.date)}{" "}
                    <span className="font-normal text-muted">
                      · {day.date}
                    </span>
                  </h3>
                  <p className="text-xs text-muted">
                    {day.totals.calories} kcal · {day.totals.proteinG} g protein
                    · {formatPaise(day.spendPaise)}
                  </p>
                </div>
                <MealLogList meals={day.meals} onChanged={onRefresh} />
                {day.meals[0] ? (
                  <p className="text-[10px] text-muted">
                    Latest meal logged at {formatIstTime(day.meals[0].consumedAt)}{" "}
                    IST
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
