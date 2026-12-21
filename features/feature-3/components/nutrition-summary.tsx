import { formatPaise } from "@/shared/lib/money";
import { Card } from "@/shared/ui/primitives/card";
import type { TodaySummary } from "@/features/feature-3/lib/types";

function MacroCard({
  label,
  value,
  target,
  tone,
  softTone,
}: {
  label: string;
  value: number;
  target: number;
  tone: string;
  softTone: string;
}) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  const roundedValue = Math.round(value * 10) / 10;
  const roundedTarget = Math.round(target * 10) / 10;

  return (
    <div className="rounded-2xl border border-border bg-surface p-3.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-bold text-ink">{label}</span>
        <span className={`rounded-pill px-2 py-0.5 text-[10px] font-bold ${softTone}`}>
          {pct}%
        </span>
      </div>
      <p className="mt-1.5 text-lg font-extrabold tracking-tight text-ink">
        {roundedValue}g
        <span className="ml-1 text-xs font-medium text-muted">
          / {roundedTarget}g
        </span>
      </p>
      <div className="mt-2 h-2 w-full overflow-hidden rounded-pill bg-surface-raised">
        <div
          className={`h-full rounded-pill transition-all ${tone}`}
          style={{ width: `${Math.max(value > 0 ? 4 : 0, pct)}%` }}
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
    <Card className="space-y-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-muted">
            Calories remaining today
          </p>
          <p className="mt-1 text-3xl font-extrabold tracking-tight text-ink">
            {remainingCalories.toLocaleString()}{" "}
            <span className="text-base font-semibold text-muted">kcal left</span>
          </p>
        </div>
        <div className="text-left sm:text-right">
          <p className="text-sm font-bold text-ink">
            {Math.round(today.totals.calories)} / {Math.round(today.targets.calories)} kcal
          </p>
          <p className="text-xs text-muted">
            {today.targets.source === "user_override"
              ? "Custom target"
              : "Estimated target"}
          </p>
        </div>
      </div>

      <div className="h-3 w-full overflow-hidden rounded-pill bg-surface">
        <div
          className="h-full rounded-pill bg-primary transition-all"
          style={{ width: `${Math.max(today.totals.calories > 0 ? 3 : 0, caloriePct)}%` }}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <MacroCard
          label="Protein"
          value={today.totals.proteinG}
          target={today.targets.proteinG}
          tone="bg-mint"
          softTone="bg-mint-soft text-mint"
        />
        <MacroCard
          label="Carbs"
          value={today.totals.carbsG}
          target={today.targets.carbsG}
          tone="bg-primary"
          softTone="bg-primary-soft text-primary-strong"
        />
        <MacroCard
          label="Fat"
          value={today.totals.fatG}
          target={today.targets.fatG}
          tone="bg-warning"
          softTone="bg-warning/10 text-warning"
        />
      </div>

      <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-muted">Today&apos;s food budget</p>
          <p className="text-base font-extrabold text-ink">
            {formatPaise(today.remainingBudgetPaise)}{" "}
            <span className="text-xs font-medium text-muted">
              left of {formatPaise(today.dailyBudgetPaise)}
            </span>
          </p>
        </div>
        <div className="w-full sm:max-w-[220px]">
          <div className="h-2.5 w-full overflow-hidden rounded-pill bg-surface-raised">
            <div
              className={`h-full rounded-pill transition-all ${budgetPct >= 90 ? "bg-danger" : "bg-mint"}`}
              style={{ width: `${Math.max(today.spendPaise > 0 ? 4 : 0, budgetPct)}%` }}
            />
          </div>
          <p className="mt-1 text-right text-[11px] text-muted">
            {formatPaise(today.monthlySpendPaise)} / {formatPaise(today.monthlyBudgetPaise)} this month
          </p>
        </div>
      </div>
    </Card>
  );
}
