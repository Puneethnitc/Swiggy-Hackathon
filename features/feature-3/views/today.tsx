"use client";

import Link from "next/link";
import { NutriBot } from "@/shared/ui/nutri-bot";
import type { NutriState } from "@/features/feature-3/lib/types";
import { ConnectSwiggy } from "@/features/feature-3/components/connect-swiggy";
import { MealLogList } from "@/features/feature-3/components/meal-log-list";
import { MessMenuWatch } from "@/features/feature-3/components/mess-menu-watch";
import { NotificationList } from "@/features/feature-3/components/notification-list";
import {
  BarChartIcon,
  SlidersIcon,
  SparklesIcon,
  UtensilsIcon,
} from "@/features/feature-3/components/nutri-icons";
import { NutritionSummary } from "@/features/feature-3/components/nutrition-summary";

type ReadyState = Extract<NutriState, { status: "ready" }>;

const QUICK_ACTIONS = [
  {
    href: "/nutri/log",
    title: "Log a meal",
    hint: "Snap a photo or type what you ate",
    Icon: UtensilsIcon,
    iconTone: "bg-primary-soft text-primary",
  },
  {
    href: "/nutri/assistant",
    title: "Ask Nutri",
    hint: "Get Swiggy picks for your budget",
    Icon: SparklesIcon,
    iconTone: "bg-mint-soft text-mint",
  },
  {
    href: "/nutri/history",
    title: "History",
    hint: "Review your weekly calories & spend",
    Icon: BarChartIcon,
    iconTone: "bg-warning/10 text-warning",
  },
  {
    href: "/nutri/profile",
    title: "Goals & budget",
    hint: "Edit diet, targets, and daily limit",
    Icon: SlidersIcon,
    iconTone: "bg-surface text-ink",
  },
] as const;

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
  const firstName = actor.displayName.split(" ")[0] || "there";
  const unread = notifications.filter(
    (item) => item.status === "unread",
  ).length;

  return (
    <div className="space-y-6">
      {/* Friendly Nutri welcome hero */}
      <section className="relative overflow-hidden rounded-[24px] bg-primary p-6 text-white sm:p-8">
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-lg space-y-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Hi {firstName}, let&apos;s plan today&apos;s meals.
            </h1>
            <p className="text-sm leading-relaxed text-white/85">
              Log what you eat in seconds and ask Nutri for live Swiggy dishes
              that fit your daily budget and goals.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              <Link
                href="/nutri/log"
                className="inline-flex h-11 items-center rounded-pill bg-white px-5 text-sm font-bold text-primary-strong transition-colors hover:bg-primary-soft"
              >
                + Log a meal
              </Link>
              <Link
                href="/nutri/assistant"
                className="inline-flex h-11 items-center rounded-pill border border-white/35 bg-white/10 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/20"
              >
                Ask what to eat
              </Link>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-center">
            <div className="grid size-32 place-items-center rounded-full bg-white/15 sm:size-36">
              <NutriBot className="size-28 sm:size-32" withFood />
            </div>
          </div>
        </div>
      </section>

      {!profile ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-primary/25 bg-primary-soft p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-base font-bold text-ink">
              Set up your Nutri profile
            </p>
            <p className="max-w-lg text-sm text-muted">
              Tell Nutri your diet, goals, and daily food budget (takes about 30
              seconds) to unlock personalized targets and dish ideas.
            </p>
          </div>
          <Link
            href="/nutri/profile"
            className="inline-flex h-11 shrink-0 items-center justify-center rounded-pill bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary-strong"
          >
            Set up profile
          </Link>
        </div>
      ) : null}

      {state.swiggy.status !== "connected" ? (
        <ConnectSwiggy state={state.swiggy} />
      ) : null}

      {today ? <NutritionSummary today={today} /> : null}

      {/* Friendly quick-action grid */}
      <section aria-label="Quick actions" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.Icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className="group flex items-start gap-3 rounded-2xl border border-border bg-surface-raised p-4 transition-colors hover:border-primary/40"
            >
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-xl transition-transform group-hover:scale-105 ${action.iconTone}`}
              >
                <Icon className="size-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-ink">
                  {action.title}
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-muted">
                  {action.hint}
                </span>
              </span>
            </Link>
          );
        })}
      </section>

      <MessMenuWatch />

      {notifications.length > 0 ? (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-ink">Reminders</h2>
            <span className="text-xs text-muted">{unread} unread</span>
          </div>
          <NotificationList
            items={notifications}
            onUpdated={onNotificationsUpdated}
          />
        </section>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">Today&apos;s meals</h2>
          {today ? (
            <span className="rounded-pill bg-surface-raised px-2.5 py-0.5 text-xs font-medium text-muted ring-1 ring-border">
              {today.meals.length} logged
            </span>
          ) : null}
        </div>
        <MealLogList
          meals={today?.meals ?? []}
          onChanged={onRefresh}
          emptyTitle="No meals logged yet today"
          emptyDescription="Add your breakfast, lunch, or a snack by typing it or snapping a quick photo. You can always review and edit before saving."
        />
      </section>

      <p className="text-center text-xs text-muted">
        Nutrition numbers are helpful estimates, not medical advice. Your diary
        is saved automatically.
      </p>
    </div>
  );
}
