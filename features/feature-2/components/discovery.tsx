"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatPaise } from "@/shared/lib/money";
import { Button, buttonStyles } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { EmptyState } from "@/shared/ui/primitives/empty-state";
import { ErrorState } from "@/shared/ui/primitives/error-state";
import { Skeleton } from "@/shared/ui/primitives/skeleton";
import { Timer } from "@/shared/ui/primitives/timer";
import { FeatureHeader } from "@/features/feature-2/components/feature-header";
import { LiveBadge } from "@/features/feature-2/components/live-badge";
import { StatusPill, VerticalPill } from "@/features/feature-2/components/status-pill";
import { useLiveSync } from "@/features/feature-2/hooks/use-live-sync";
import { fetchDiscovery } from "@/features/feature-2/lib/queries";
import type {
  Actor,
  DiscoveryEntry,
  Vertical,
} from "@/features/feature-2/lib/types";
import { sweepExpiredAction } from "@/features/feature-2/server/actions";

type VerticalFilter = "all" | Vertical;

export function Discovery({ actor }: { actor: Actor }) {
  const [entries, setEntries] = useState<DiscoveryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [vertical, setVertical] = useState<VerticalFilter>("all");
  const [storeId, setStoreId] = useState("all");

  const load = useCallback(async () => {
    try {
      const rows = await fetchDiscovery(
        actor.campusId,
        vertical === "all" ? {} : { vertical },
      );
      setEntries(rows);
      setError(null);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load campus orders.",
      );
    } finally {
      setLoading(false);
    }
  }, [actor.campusId, vertical]);

  const live = useLiveSync({ campusId: actor.campusId, onChange: load });

  useEffect(() => {
    void Promise.resolve().then(() => {
      setLoading(true);
      void load();
    });
  }, [load]);

  useEffect(() => {
    let active = true;
    const sweep = async () => {
      const result = await sweepExpiredAction();
      if (active && result.ok && result.data > 0) void load();
    };
    void sweep();
    const timer = setInterval(sweep, 15_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [load]);

  const storeOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of entries) {
      map.set(entry.order.store_id, entry.order.store_name);
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [entries]);

  const visible = useMemo(
    () =>
      storeId === "all"
        ? entries
        : entries.filter((entry) => entry.order.store_id === storeId),
    [entries, storeId],
  );

  return (
    <div className="space-y-5">
      <FeatureHeader
        actor={actor}
        title="Campus group orders"
        subtitle="Find an order on your campus, add your items, and split delivery. No link needed."
        actions={<LiveBadge mode={live.mode} onRetry={live.retry} />}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Link href="/group-orders/new" className={buttonStyles("primary", "md")}>
          + Start a group order
        </Link>
        <Button variant="secondary" onClick={() => void load()} disabled={loading}>
          Refresh
        </Button>
        <span className="text-xs text-muted">
          {visible.length} active order{visible.length === 1 ? "" : "s"} ·{" "}
          {actor.campusName}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["all", "food", "instamart"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={vertical === option}
            onClick={() => {
              setVertical(option);
              setStoreId("all");
            }}
            className={
              vertical === option
                ? "rounded-pill bg-ink px-3 py-1.5 text-xs font-semibold text-white"
                : "rounded-pill border border-border bg-surface-raised px-3 py-1.5 text-xs font-semibold text-muted hover:border-primary/40"
            }
          >
            {option === "all"
              ? "All"
              : option === "food"
                ? "Food"
                : "Instamart"}
          </button>
        ))}
        <select
          aria-label="Filter by store"
          value={storeId}
          onChange={(event) => setStoreId(event.target.value)}
          className="min-h-9 rounded-pill border border-border bg-surface-raised px-3 text-xs font-medium"
        >
          <option value="all">All stores</option>
          {storeOptions.map((store) => (
            <option key={store.id} value={store.id}>
              {store.name}
            </option>
          ))}
        </select>
      </div>

      {error ? (
        <ErrorState
          title="Campus orders did not load"
          description={error}
          action={
            <Button variant="secondary" onClick={() => void load()}>
              Retry
            </Button>
          }
        />
      ) : null}

      {loading && entries.length === 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          <Skeleton className="h-52 w-full" />
          <Skeleton className="h-52 w-full" />
        </div>
      ) : null}

      {!loading && !error && visible.length === 0 ? (
        <EmptyState
          title="No active orders on this campus yet"
          description="Start one and other students will discover it here without a shared link."
          action={
            <Link href="/group-orders/new" className={buttonStyles("primary", "md")}>
              Create the first order
            </Link>
          }
        />
      ) : null}

      <div className="grid gap-3 md:grid-cols-2">
        {visible.map((entry) => (
          <Card key={entry.order.id} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <VerticalPill vertical={entry.order.vertical} />
                <StatusPill status={entry.order.status} />
              </div>
              <span className="text-xs text-muted">
                Host · {entry.hostName}
              </span>
            </div>

            <div>
              <p className="text-base font-semibold">{entry.order.store_name}</p>
              <p className="text-xs text-muted">
                {entry.order.delivery_location}
              </p>
            </div>

            <dl className="grid grid-cols-3 gap-2 rounded-xl bg-surface p-3 text-center">
              <div>
                <dt className="text-[10px] uppercase tracking-wide text-muted">
                  Members
                </dt>
                <dd className="text-sm font-semibold">{entry.memberCount}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-wide text-muted">
                  Items
                </dt>
                <dd className="text-sm font-semibold">{entry.itemCount}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-wide text-muted">
                  Subtotal
                </dt>
                <dd className="text-sm font-semibold">
                  {formatPaise(entry.subtotalPaise)}
                </dd>
              </div>
            </dl>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-muted">
                Delivery estimate {formatPaise(entry.order.delivery_fee_paise)}
              </span>
              {entry.order.status === "OPEN" ? (
                <span className="inline-flex items-center gap-1">
                  <span className="text-muted">Closes in</span>
                  <Timer closesAt={entry.order.closes_at} className="text-sm" />
                </span>
              ) : (
                <span className="font-semibold text-primary-strong">
                  Locked for payment
                </span>
              )}
            </div>

            <Link
              href={`/group-orders/${entry.order.id}`}
              className={buttonStyles("secondary", "md", "w-full")}
            >
              Open shared cart →
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
