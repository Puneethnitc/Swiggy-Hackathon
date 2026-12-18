"use client";

import Link from "next/link";
import type { NutriMateState } from "@/features/feature-3/lib/types";
import { ConnectSwiggy } from "@/features/feature-3/components/connect-swiggy";
import { LiveDataBadge } from "@/features/feature-3/components/live-data-badge";
import { MealLogList } from "@/features/feature-3/components/meal-log-list";
import { NotificationList } from "@/features/feature-3/components/notification-list";
import { NutritionSummary } from "@/features/feature-3/components/nutrition-summary";

type ReadyState = Extract<NutriMateState, { status: "ready" }>;

export function TodayView({
  state,
  onRefresh,
  onNotificationsUpdated,
}: {
  state: ReadyState;
  onRefresh: () => Promise<void>;
  onNotificationsUpdated: (items: ReadyState["notifications"]) => void;
}) {
  const { actor, profile, today, notifications } = state;
  const unread = notifications.filter(
    (item) => item.status === "unread",
  ).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Hi, {actor.displayName.split(" ")[0] || "there"}
          </h1>
          <p className="mt-0.5 text-sm text-muted">
            {actor.campusName} · Personal food memory & live Swiggy discovery
          </p>
        </div>
        <LiveDataBadge>Live-only · no mock catalog</LiveDataBadge>
      </div>

      <ConnectSwiggy state={state.swiggy} />

      {!profile ? (
        <div className="rounded-card border border-primary/30 bg-primary-soft p-4">
          <p className="text-base font-semibold">Set up your NutriMate profile</p>
          <p className="mt-1 text-sm text-muted">
            Add basic details, diet, estimated targets, and budgets to unlock
            meal estimates and live recommendations.
          </p>
          <Link
            href="/nutrimate/profile"
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-pill bg-primary px-4 text-sm font-semibold text-white"
          >
            Create profile
          </Link>
        </div>
      ) : null}

      {today ? <NutritionSummary today={today} /> : null}

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Link
          href="/nutrimate/log"
          className="flex min-h-12 items-center justify-center rounded-pill bg-primary px-4 text-sm font-semibold text-white"
        >
          Log a meal
        </Link>
        <Link
          href="/nutrimate/assistant"
          className="flex min-h-12 items-center justify-center rounded-pill border border-border bg-surface-raised px-4 text-sm font-semibold"
        >
          Ask what to eat
        </Link>
        <Link
          href="/nutrimate/history"
          className="flex min-h-12 items-center justify-center rounded-pill border border-border bg-surface-raised px-4 text-sm font-semibold"
        >
          Weekly history
        </Link>
      </div>

      {notifications.length > 0 ? (
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">In-app reminders</h2>
            <span className="text-xs text-muted">
              {unread} unread · opt-in only
            </span>
          </div>
          <NotificationList
            items={notifications}
            onUpdated={onNotificationsUpdated}
          />
        </section>
      ) : null}

      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">Today&apos;s meals</h2>
          {today ? (
            <span className="text-xs text-muted">
              {today.meals.length} logged
            </span>
          ) : null}
        </div>
        <MealLogList
          meals={today?.meals ?? []}
          onChanged={onRefresh}
          emptyTitle="No meals logged today"
          emptyDescription="Describe a meal, upload a photo, or enter it manually. You will always review an editable preview before saving."
        />
      </section>

      <p className="rounded-xl border border-border bg-surface-raised p-3 text-[11px] leading-relaxed text-muted">
        Saved diary data stays readable even if NVIDIA NIM is temporarily
        unavailable. Estimates are general guidance, not medical advice. No
        orders, payments, table bookings, or order-history import happen here.
      </p>
    </div>
  );
}
