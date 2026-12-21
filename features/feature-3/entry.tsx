"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { clientEnv } from "@/shared/config/env";
import { Button } from "@/shared/ui/primitives/button";
import { CampusPassCard } from "@/shared/ui/campus-pass";
import { NutriBot } from "@/shared/ui/nutri-bot";
import { ErrorState } from "@/shared/ui/primitives/error-state";
import { Skeleton } from "@/shared/ui/primitives/skeleton";
import type {
  AssistantMessage,
  NotificationItem,
  NutriState,
} from "@/features/feature-3/lib/types";
import { loadNutriState } from "@/features/feature-3/server/actions";
import { AssistantView } from "@/features/feature-3/views/assistant";
import {
  BarChartIcon,
  SlidersIcon,
  SparklesIcon,
  SunIcon,
  UtensilsIcon,
} from "@/features/feature-3/components/nutri-icons";
import { HistoryView } from "@/features/feature-3/views/history";
import { LogMealView } from "@/features/feature-3/views/log-meal";
import { ProfileView } from "@/features/feature-3/views/profile";
import { TodayView } from "@/features/feature-3/views/today";
import { cn } from "@/shared/lib/cn";

const TABS = [
  { key: "today", href: "/nutri", label: "Today", Icon: SunIcon },
  { key: "log", href: "/nutri/log", label: "Log Meal", Icon: UtensilsIcon },
  { key: "assistant", href: "/nutri/assistant", label: "Ask Nutri", Icon: SparklesIcon },
  { key: "history", href: "/nutri/history", label: "History", Icon: BarChartIcon },
  { key: "profile", href: "/nutri/profile", label: "Profile", Icon: SlidersIcon },
] as const;

type ViewKey = (typeof TABS)[number]["key"];

function viewFromSubpath(subpath: string[]): ViewKey {
  const first = (subpath[0] ?? "").toLowerCase();
  if (first === "log" || first === "log-meal") return "log";
  if (first === "assistant" || first === "ask") return "assistant";
  if (first === "history") return "history";
  if (first === "profile") return "profile";
  return "today";
}

let cachedNutriState: NutriState | null = null;

export default function NutriEntry({ subpath }: { subpath: string[] }) {
  const view = viewFromSubpath(subpath);
  const [state, setState] = useState<NutriState | null>(cachedNutriState);
  const [refreshing, setRefreshing] = useState(false);

  const commitState = useCallback(
    (updater: NutriState | ((current: NutriState | null) => NutriState | null)) => {
      setState((current) => {
        const next =
          typeof updater === "function" ? updater(current) : updater;
        if (next && next.status === "ready") {
          cachedNutriState = next;
        }
        return next;
      });
    },
    [],
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const next = await loadNutriState();
      commitState(next);
    } finally {
      setRefreshing(false);
    }
  }, [commitState]);

  useEffect(() => {
    let active = true;
    loadNutriState()
      .then((next) => {
        if (active) commitState(next);
      })
      .catch((error: unknown) => {
        if (active && !cachedNutriState) {
          commitState({
            status: "error",
            message:
              error instanceof Error
                ? error.message
                : "Could not load Nutri.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [commitState]);

  function updateNotifications(items: NotificationItem[]) {
    commitState((current) =>
      current && current.status === "ready"
        ? { ...current, notifications: items }
        : current,
    );
  }

  function updateThread(messages: AssistantMessage[]) {
    commitState((current) =>
      current && current.status === "ready"
        ? { ...current, thread: messages }
        : current,
    );
  }

  if (!state) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface-raised p-4">
          <NutriBot className="size-12 shrink-0 animate-pulse" withFood={false} />
          <div className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-48" />
          </div>
        </div>
        <Skeleton className="h-11 w-full rounded-pill" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </div>
    );
  }

  if (state.status === "config-error") {
    return (
      <ErrorState
        title="Nutri isn't available right now"
        description="Please try again later."
        action={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void refresh()}
            disabled={refreshing}
          >
            {refreshing ? "Checking…" : "Try again"}
          </Button>
        }
      />
    );
  }

  if (state.status === "campus-required") {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center gap-4 rounded-2xl bg-primary-soft p-5">
          <NutriBot className="size-16 shrink-0" />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-ink">
              Meet Nutri
            </h1>
            <p className="mt-1 text-sm text-muted">
              Sign in with your campus email to track meals, daily budget, and
              get live Swiggy suggestions.
            </p>
          </div>
        </div>
        <CampusPassCard
          domains={clientEnv.campusEmailDomains}
          highlight
        />
        <Button
          variant="secondary"
          onClick={() => void refresh()}
          disabled={refreshing}
        >
          {refreshing ? "Checking Campus Pass…" : "I've verified — open Nutri"}
        </Button>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <ErrorState
        title="Nutri could not load"
        description={state.message}
        action={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void refresh()}
            disabled={refreshing}
          >
            Try again
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="sticky top-[61px] z-20 -mx-4 flex flex-wrap items-center justify-between gap-3 bg-surface/95 px-4 py-2.5 backdrop-blur">
        <nav
          aria-label="Nutri sections"
          className="max-w-full overflow-x-auto pb-0.5"
        >
          <div className="flex min-w-max gap-1 rounded-pill border border-border bg-surface-raised p-1 shadow-[0_2px_10px_rgb(0_0_0_/_0.05)]">
            {TABS.map((tab) => {
              const active = view === tab.key;
              const Icon = tab.Icon;
              return (
                <Link
                  key={tab.key}
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-pill px-4 py-1.5 text-sm font-semibold transition-colors",
                    active
                      ? "bg-primary text-white shadow-sm"
                      : "text-muted hover:bg-surface hover:text-ink",
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  {tab.label}
                </Link>
              );
            })}
          </div>
        </nav>

        {refreshing ? (
          <span role="status" className="text-xs font-medium text-muted">
            Updating…
          </span>
        ) : null}
      </div>

      {view === "today" ? (
        <TodayView
          state={state}
          onRefresh={refresh}
          onNotificationsUpdated={updateNotifications}
        />
      ) : null}
      {view === "log" ? <LogMealView onSaved={refresh} /> : null}
      {view === "assistant" ? (
        <AssistantView
          state={state}
          onThreadUpdated={updateThread}
          onDiaryUpdated={refresh}
        />
      ) : null}
      {view === "history" ? (
        <HistoryView state={state} onRefresh={refresh} />
      ) : null}
      {view === "profile" ? (
        <ProfileView state={state} onRefresh={refresh} />
      ) : null}
    </div>
  );
}
