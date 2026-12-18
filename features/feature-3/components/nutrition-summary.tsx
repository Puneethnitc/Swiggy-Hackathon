import { formatPaise } from "@/shared/lib/money";
import { Card } from "@/shared/ui/primitives/card";
import type { TodaySummary } from "@/features/feature-3/lib/types";
import { LiveDataBadge } from "@/features/feature-3/components/live-data-badge";

function MacroBar({
  label,
  value,
  target,
  unit,
  tone,
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
  tone: string;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-semibold text-ink">{label}</span>
        <span className="truncate text-muted">
          {Math.round(value * 10) / 10}
          {unit} / {Math.round(target * 10) / 10}
          {unit}
        </span>
      </div>
      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-pill bg-surface">
        <div
          className={`h-full rounded-pill ${tone}`}
          style={{ width: `${Math.max(2, pct)}%` }}
        />
      </div>
    </div>
  );
}

export function NutritionSummary({ today }: { today: TodaySummary }) {
  const caloriePct =
    today.targets.calories > 0
      ? Math.min(100, Math.round((today.totals.calories / today.targets.calories) * 100))
      : 0;
  const remainingCalories = Math.max(
    0,
    Math.round(today.targets.calories - today.totals.calories),
  );
  const budgetPct =
    today.dailyBudgetPaise > 0
      ? Math.min(100, Math.round((today.spendPaise / today.dailyBudgetPaise) * 100))
      : 0;

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Today&apos;s estimates
          </p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">
            {today.totals.calories}{" "}
            <span className="text-sm font-medium text-muted">
              / {today.targets.calories} kcal
            </span>
          </p>
        </div>
        <LiveDataBadge tone={today.targets.source === "user_override" ? "primary" : "neutral"}>
          {today.targets.source === "user_override"
            ? "Your override targets"
            : "Estimated targets"}
        </LiveDataBadge>
      </div>

      <div className="mt-4">
        <div className="h-2.5 w-full overflow-hidden rounded-pill bg-surface">
          <div
            className="h-full rounded-pill bg-primary"
            style={{ width: `${Math.max(2, caloriePct)}%` }}
          />
        </div>
        <p className="mt-1.5 text-xs text-muted">
          About {remainingCalories} kcal left today · estimates, not medical advice
        </p>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <MacroBar
          label="Protein"
          value={today.totals.proteinG}
          target={today.targets.proteinG}
          unit=" g"
          tone="bg-mint"
        />
        <MacroBar
          label="Carbs"
          value={today.totals.carbsG}
          target={today.targets.carbsG}
          unit=" g"
          tone="bg-primary"
        />
        <MacroBar
          label="Fat"
          value={today.totals.fatG}
          target={today.targets.fatG}
          unit=" g"
          tone="bg-warning"
        />
      </div>

      <div className="mt-4 rounded-xl border border-border bg-surface p-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted">
            Food budget today
          </span>
          <span className="text-sm font-semibold">
            {formatPaise(today.spendPaise)} of {formatPaise(today.dailyBudgetPaise)}
          </span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-pill bg-surface-raised">
          <div
            className={`h-full rounded-pill ${budgetPct >= 90 ? "bg-danger" : "bg-primary"}`}
            style={{ width: `${Math.max(2, budgetPct)}%` }}
          />
        </div>
        <p className="mt-1.5 text-xs text-muted">
          {formatPaise(today.remainingBudgetPaise)} left today ·{" "}
          {formatPaise(today.monthlySpendPaise)} of{" "}
          {formatPaise(today.monthlyBudgetPaise)} this month
        </p>
      </div>
    </Card>
  );
}
