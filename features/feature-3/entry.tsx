"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { clientEnv } from "@/shared/config/env";
import { Button } from "@/shared/ui/primitives/button";
import { CampusPassCard } from "@/shared/ui/campus-pass";
import { ErrorState } from "@/shared/ui/primitives/error-state";
import { Skeleton } from "@/shared/ui/primitives/skeleton";
import type {
  AssistantMessage,
  NotificationItem,
  NutriMateState,
} from "@/features/feature-3/lib/types";
import { loadNutriMateState } from "@/features/feature-3/server/actions";
import { AssistantView } from "@/features/feature-3/views/assistant";
import { HistoryView } from "@/features/feature-3/views/history";
import { LogMealView } from "@/features/feature-3/views/log-meal";
import { ProfileView } from "@/features/feature-3/views/profile";
import { TodayView } from "@/features/feature-3/views/today";
import { cn } from "@/shared/lib/cn";

const TABS = [
  { key: "today", href: "/nutrimate", label: "Today" },
  { key: "log", href: "/nutrimate/log", label: "Log Meal" },
  { key: "assistant", href: "/nutrimate/assistant", label: "Ask" },
  { key: "history", href: "/nutrimate/history", label: "History" },
  { key: "profile", href: "/nutrimate/profile", label: "Profile" },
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

export default function NutriMateEntry({ subpath }: { subpath: string[] }) {
  const view = viewFromSubpath(subpath);
  const [state, setState] = useState<NutriMateState | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const next = await loadNutriMateState();
      setState(next);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    loadNutriMateState()
      .then((next) => {
        if (active) setState(next);
      })
      .catch((error: unknown) => {
        if (active) {
          setState({
            status: "error",
            message:
              error instanceof Error
                ? error.message
                : "Could not load NutriMate.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, []);

  function updateNotifications(items: NotificationItem[]) {
    setState((current) =>
      current && current.status === "ready"
        ? { ...current, notifications: items }
        : current,
    );
  }

  function updateThread(messages: AssistantMessage[]) {
    setState((current) =>
      current && current.status === "ready"
        ? { ...current, thread: messages }
        : current,
    );
  }

  if (!state) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (state.status === "config-error") {
    return (
      <ErrorState
        title="NutriMate needs live configuration"
        description={state.message}
        action={
          <div className="space-y-3">
            <ul className="list-inside list-disc text-sm text-muted">
              {state.missing.map((item) => (
                <li key={item}>
                  <code>{item}</code>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted">
              Set these in <code>.env.local</code> and restart the server.
              NutriMate never falls back to mock NIM or mock Swiggy data.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void refresh()}
              disabled={refreshing}
            >
              {refreshing ? "Checking…" : "Retry configuration check"}
            </Button>
          </div>
        }
      />
    );
  }

  if (state.status === "campus-required") {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">NutriMate</h1>
          <p className="mt-0.5 text-sm text-muted">
            Verify Campus Pass to connect your campus profile.
          </p>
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
          {refreshing ? "Checking Campus Pass…" : "I've verified — open NutriMate"}
        </Button>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <ErrorState
        title="NutriMate could not load"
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
          Swiggy NutriMate
        </p>
        {refreshing ? (
          <span role="status" className="text-[11px] text-muted">
            Refreshing…
          </span>
        ) : null}
      </div>

      <nav
        aria-label="NutriMate sections"
        className="-mx-1 overflow-x-auto pb-1"
      >
        <div className="flex min-w-max gap-1 rounded-pill border border-border bg-surface-raised p-1">
          {TABS.map((tab) => {
            const active = view === tab.key;
            return (
              <Link
                key={tab.key}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "min-h-9 whitespace-nowrap rounded-pill px-3 py-1.5 text-sm font-semibold transition-colors",
                  active
                    ? "bg-primary text-white"
                    : "text-muted hover:text-ink",
                )}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </nav>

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
