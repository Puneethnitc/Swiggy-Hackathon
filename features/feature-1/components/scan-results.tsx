"use client";

import Link from "next/link";
import { formatPaise } from "@/shared/lib/money";
import { Button, buttonStyles } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { buildGroupOrderUrl } from "@/features/feature-1/lib/handoff";
import type { StoredScanResult } from "@/features/feature-1/lib/schema";

export function ScanResults({
  result,
  retrying,
  onRetry,
}: {
  result: StoredScanResult;
  retrying: boolean;
  onRetry?: () => void;
}) {
  const worstMealEntry =
    result.menu.meals.find(
      (meal) =>
        meal.name === result.worstMeal.mealName &&
        meal.window === result.worstMeal.window,
    ) ?? result.menu.meals[0];
  const worstMealItems = worstMealEntry?.items ?? [];

  return (
    <section className="space-y-4" aria-live="polite" aria-label="MessPass results">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-2xl font-bold">Today&apos;s Escape</h2>
        {result.menuSource !== "live" ? (
          <span
            className="rounded-pill bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900"
            title="Mock NIM mode shows deterministic demo menus rather than live image recognition"
          >
            Demo menu
          </span>
        ) : null}
        {result.dealSource !== "live" ? (
          <span className="rounded-pill bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">Demo deals</span>
        ) : null}
        {result.cached ? (
          <span className="rounded-pill bg-mint-soft px-3 py-1 text-xs font-semibold text-mint">Saved scan · zero NIM calls</span>
        ) : null}
      </div>

      {result.warnings.length > 0 ? (
        <div className="rounded-card border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
          {result.warnings.map((warning) => (
            <p key={`${warning.kind}-${warning.code}`} className="mt-1 first:mt-0">{warning.message}</p>
          ))}
          {onRetry && result.warnings.some((warning) => warning.retryable) ? (
            <Button size="sm" variant="secondary" className="mt-3" onClick={onRetry} disabled={retrying}>
              {retrying ? "Retrying…" : "Retry live scan"}
            </Button>
          ) : null}
        </div>
      ) : null}

      <Card tone="primary" className="border-primary/20">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-primary-strong">
              {result.worstMeal.mealName} · {result.worstMeal.window}
            </p>
            <h3 className="mt-1 text-xl font-bold">{result.worstMeal.verdict}</h3>
            <p className="mt-1 text-sm text-muted">
              {result.menu.messName} · {result.menu.day}
              {result.menuSource === "mock" ? " · Sample demo menu (mock mode)" : ""}
            </p>
          </div>
          <div className="rounded-2xl bg-surface-raised px-3 py-2 text-right">
            <span className="block text-2xl font-black text-primary-strong">{result.worstMeal.score}</span>
            <span className="block text-[11px] font-medium text-muted">mess score / 100</span>
          </div>
        </div>
        {worstMealItems.length > 0 ? (
          <div className="mt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              {result.menuSource === "live" ? "Identified on menu" : "Menu items (demo)"}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {worstMealItems.map((item) => (
                <span key={item} className="rounded-pill border border-border/80 bg-surface-raised px-2.5 py-0.5 text-xs font-medium text-ink">
                  {item}
                </span>
              ))}
            </div>
          </div>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-1.5">
          {result.worstMeal.signals.slice(0, 4).map((signal) => (
            <span key={signal} className="rounded-pill bg-surface-raised/80 px-2.5 py-1 text-[11px] text-muted">{signal}</span>
          ))}
        </div>
      </Card>

      <div>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">
              {result.deals.length === 3 ? "Three budget escapes" : "Qualifying budget escapes"}
            </h3>
            <p className="text-sm text-muted">Ranked for this meal, your budget, rating, and arrival time.</p>
          </div>
          <span className="shrink-0 text-xs font-semibold text-primary-strong">
            {result.deals.length} {result.deals.length === 1 ? "pick" : "picks"}
          </span>
        </div>
        {result.deals.length === 0 ? (
          <Card className="p-4 text-sm text-muted">
            No verified live dishes met the budget and ETA limits for this scan.
          </Card>
        ) : (
          <ol className="grid gap-3 lg:grid-cols-3">
            {result.deals.map((deal, index) => (
              <li key={`${deal.restaurantId}-${deal.id}`} className="min-w-0">
                <Card className="flex h-full flex-col p-4">
                  <div className="flex items-center gap-2">
                    <span className="grid size-7 place-items-center rounded-pill bg-primary-soft text-xs font-bold text-primary-strong">{index + 1}</span>
                    {deal.source !== "live" ? (
                      <span className="rounded-pill bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">Demo deal</span>
                    ) : null}
                    {deal.isBestseller ? <span className="ml-auto text-[11px] font-semibold text-primary-strong">Bestseller</span> : null}
                  </div>
                  <h4 className="mt-3 text-lg font-bold leading-snug">{deal.name}</h4>
                  <p className="mt-1 truncate text-sm text-muted" title={deal.restaurantName}>{deal.restaurantName}</p>
                  <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="text-2xl font-black">{formatPaise(deal.pricePaise)}</span>
                    <span className="text-sm font-semibold">{Math.round(deal.etaMinutes)} min</span>
                    <span className="text-sm text-muted">{deal.rating === null ? "New" : `${deal.rating.toFixed(1)}★`}</span>
                  </div>
                  <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">{deal.whyNow}</p>
                  <Link href={buildGroupOrderUrl(deal)} className={buttonStyles("primary", "md", "mt-4 w-full")}>
                    Order with friends
                  </Link>
                </Card>
              </li>
            ))}
          </ol>
        )}
      </div>

      <details className="rounded-xl border border-border bg-surface-raised px-4 py-3 text-sm">
        <summary className="cursor-pointer font-semibold">Compare all meal windows</summary>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {result.mealScores.map((meal) => {
            const mealItems = result.menu.meals.find(
              (entry) => entry.name === meal.mealName && entry.window === meal.window,
            )?.items;
            return (
              <div key={`${meal.mealName}-${meal.window}`} className="rounded-xl bg-surface p-3">
                <div className="flex justify-between gap-3 font-medium"><span>{meal.mealName}</span><span>{meal.score}/100</span></div>
                <p className="mt-1 text-xs text-muted">{meal.window} · {meal.verdict}</p>
                {mealItems && mealItems.length > 0 ? (
                  <p className="mt-1 text-xs text-muted/90">{mealItems.join(", ")}</p>
                ) : null}
              </div>
            );
          })}
        </div>
      </details>
    </section>
  );
}
