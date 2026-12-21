"use client";

import Link from "next/link";
import { useState } from "react";
import { formatPaise } from "@/shared/lib/money";
import { cn } from "@/shared/lib/cn";
import { NutriBot } from "@/shared/ui/nutri-bot";
import { Button, buttonStyles } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import {
  formatIstDateLabel,
  formatIstTime,
  istDateKey,
} from "@/features/feature-3/lib/dates";
import type { NutriState } from "@/features/feature-3/lib/types";
import { MealLogList } from "@/features/feature-3/components/meal-log-list";
import {
  BarChartIcon,
  SparklesIcon,
  SunIcon,
  UtensilsIcon,
} from "@/features/feature-3/components/nutri-icons";
import { exportNutriData } from "@/features/feature-3/server/actions";

type ReadyState = Extract<NutriState, { status: "ready" }>;

function DownloadIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" x2="12" y1="15" y2="3" />
    </svg>
  );
}

function shortDayLabel(dateStr: string): string {
  const full = formatIstDateLabel(dateStr);
  if (full === "Today" || full === "Yesterday") return full;
  // Turn "Tue, 15 Dec" into "Tue 15"
  const parts = full.replace(",", "").split(" ");
  return parts.length >= 2 ? `${parts[0]} ${parts[1]}` : full;
}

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
  const avgCalories =
    weekly.daysLogged > 0
      ? Math.round(weekly.totalCalories / weekly.daysLogged)
      : 0;

  async function handleExport() {
    setError(null);
    setExporting(true);
    try {
      const result = await exportNutriData();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const blob = new Blob([result.data.json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `nutri-export-${todayKey}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  const statCards = [
    {
      label: "Days logged",
      value: `${weekly.daysLogged} / 7`,
      hint: weekly.daysLogged === 7 ? "Full streak" : "Last 7 days",
      Icon: BarChartIcon,
      tone: "bg-primary-soft text-primary",
    },
    {
      label: "Avg protein",
      value: `${Math.round(weekly.avgProteinG)} g`,
      hint: "Per logged day",
      Icon: SparklesIcon,
      tone: "bg-mint-soft text-mint",
    },
    {
      label: "Total spend",
      value: formatPaise(weekly.totalSpendPaise),
      hint: "Logged meals",
      Icon: UtensilsIcon,
      tone: "bg-warning/10 text-warning",
    },
    {
      label: "Breakfasts",
      value: `${weekly.breakfastDays} / 7`,
      hint:
        weekly.skippedBreakfastDays > 0
          ? `${weekly.skippedBreakfastDays} skipped`
          : "On track",
      Icon: SunIcon,
      tone: "bg-surface text-ink",
    },
  ] as const;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-ink">
            Weekly history
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            Your last 7 days of meals, protein, and food spend.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void handleExport()}
          disabled={exporting}
        >
          <DownloadIcon className="size-3.5" />
          {exporting ? "Exporting…" : "Export data"}
        </Button>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm font-medium text-danger"
        >
          {error}
        </p>
      ) : null}

      {/* Stat cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map(({ label, value, hint, Icon, tone }) => (
          <Card key={label} className="flex items-start gap-3 p-4">
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-xl",
                tone,
              )}
            >
              <Icon className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-muted">{label}</p>
              <p className="mt-0.5 truncate text-xl font-extrabold tracking-tight text-ink">
                {value}
              </p>
              <p className="text-[11px] text-muted">{hint}</p>
            </div>
          </Card>
        ))}
      </div>

      {/* Vertical 7-day calorie chart */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink">Calories by day</h2>
            <p className="mt-0.5 text-xs text-muted">
              {weekly.totalCalories.toLocaleString()} kcal total ·{" "}
              {avgCalories.toLocaleString()} kcal avg per logged day
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-primary" />
              Today
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-primary/45" />
              Logged
            </span>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-7 gap-2 sm:gap-4">
          {weekly.days.map((day) => {
            const isToday = day.date === todayKey;
            const hasCalories = day.totals.calories > 0;
            const pct = hasCalories
              ? Math.max(10, Math.round((day.totals.calories / maxCalories) * 100))
              : 0;
            return (
              <div
                key={day.date}
                className="flex flex-col items-center gap-2"
              >
                <span
                  className={cn(
                    "text-[11px] font-bold tabular-nums",
                    hasCalories ? "text-ink" : "text-muted/60",
                  )}
                >
                  {hasCalories ? Math.round(day.totals.calories) : "0"}
                </span>

                <div className="relative flex h-36 w-full max-w-[44px] items-end overflow-hidden rounded-2xl bg-surface p-1">
                  {hasCalories ? (
                    <div
                      className={cn(
                        "w-full rounded-xl transition-all duration-300",
                        isToday ? "bg-primary" : "bg-primary/45",
                      )}
                      style={{ height: `${pct}%` }}
                      title={`${formatIstDateLabel(day.date)}: ${Math.round(day.totals.calories)} kcal`}
                    />
                  ) : (
                    <div className="h-1.5 w-full rounded-full bg-border/80" />
                  )}
                </div>

                <span
                  className={cn(
                    "whitespace-nowrap text-[11px] font-semibold",
                    isToday ? "text-primary-strong" : "text-muted",
                  )}
                >
                  {shortDayLabel(day.date)}
                </span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Meal log */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">
            Meal log · last 14 days
          </h2>
          {daysWithMeals.length > 0 ? (
            <span className="rounded-pill bg-surface-raised px-2.5 py-0.5 text-xs font-medium text-muted ring-1 ring-border">
              {daysWithMeals.length} day{daysWithMeals.length === 1 ? "" : "s"}
            </span>
          ) : null}
        </div>

        {daysWithMeals.length === 0 ? (
          <Card className="flex flex-col items-center p-8 text-center">
            <NutriBot className="size-20" withFood />
            <h3 className="mt-3 text-base font-bold text-ink">
              No saved meals yet
            </h3>
            <p className="mt-1 max-w-sm text-sm text-muted">
              Once you log a meal, your daily timeline, calorie chart, and food
              spend will show up here automatically.
            </p>
            <Link
              href="/nutri/log"
              className={cn(buttonStyles("primary", "sm"), "mt-4")}
            >
              Log your first meal
            </Link>
          </Card>
        ) : (
          <div className="space-y-5">
            {daysWithMeals.map((day) => (
              <div key={day.date} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-ink">
                    {formatIstDateLabel(day.date)}
                    <span className="ml-2 text-xs font-normal text-muted">
                      {day.date}
                    </span>
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    <span className="rounded-pill bg-surface-raised px-2.5 py-0.5 text-ink ring-1 ring-border">
                      {Math.round(day.totals.calories)} kcal
                    </span>
                    <span className="rounded-pill bg-mint-soft px-2.5 py-0.5 text-mint">
                      {Math.round(day.totals.proteinG)}g P
                    </span>
                    <span className="rounded-pill bg-primary-soft px-2.5 py-0.5 text-primary-strong">
                      {formatPaise(day.spendPaise)}
                    </span>
                  </div>
                </div>
                <MealLogList meals={day.meals} onChanged={onRefresh} />
                {day.meals[0] ? (
                  <p className="text-[11px] text-muted">
                    Latest entry at {formatIstTime(day.meals[0].consumedAt)} IST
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
