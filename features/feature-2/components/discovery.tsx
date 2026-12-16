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
    <div className="space-y-4">
      <FeatureHeader
        actor={actor}
        title="Campus group orders"
        subtitle="Find an order on your campus, add your items, and split delivery. No link needed."
        actions={
          <>
            <Link
              href="/group-orders/new"
              className={buttonStyles("primary", "md")}
            >
              + Start a group order
            </Link>
            <LiveBadge mode={live.mode} onRetry={live.retry} />
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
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
                ? "rounded-pill bg-primary px-3 py-1.5 text-xs font-semibold text-white shadow-sm"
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
        <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48 w-full" />
          ))}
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

      <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
        {visible.map((entry) => (
          <OrderCard key={entry.order.id} entry={entry} />
        ))}
      </div>
    </div>
  );
}

function OrderCard({ entry }: { entry: DiscoveryEntry }) {
  const {
    order,
    memberCount,
    itemCount,
    subtotalPaise,
    hostName,
  } = entry;
  const isOpen = order.status === "OPEN";

  return (
    <Card className="flex flex-col h-full overflow-hidden">
      <div className="relative h-32 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-black/40 to-transparent z-10" />
        <Link
          href={`/group-orders/${order.id}`}
          className="absolute inset-0 z-20"
        />
        <div className="absolute inset-0 bg-surface-raised flex items-center justify-center">
          <span className="text-xs text-muted">No image</span>
        </div>
        <div className="absolute top-2 right-2 z-30">
          <span className="text-[10px] font-bold text-white shadow-md bg-mint px-1.5 py-0.5 rounded">
            Food
          </span>
        </div>
      </div>

      <div className="p-3 flex flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-1">
            <VerticalPill vertical={order.vertical} />
            <StatusPill status={order.status} />
          </div>
          <span className="text-xs text-muted ml-auto">
            Host · {hostName}
          </span>
        </div>

        <h3 className="text-sm font-semibold text-ink leading-tight truncate">
          {order.store_name}
        </h3>
        <p className="text-[10px] text-muted truncate">
          {order.delivery_location}
        </p>

        <div className="flex items-baseline gap-2">
          <span className="text-xs text-muted">
            {memberCount} member{memberCount === 1 ? "" : "s"} ·
          </span>
          <span className="text-xs font-semibold">
            {itemCount} item{itemCount === 1 ? "" : "s"}
          </span>
          <span className="ml-auto text-xs font-semibold text-ink">
            {formatPaise(subtotalPaise)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-1 mt-1">
          <span className="text-[10px] text-muted">
            Delivery {formatPaise(order.delivery_fee_paise)}
          </span>
          {isOpen ? (
            <span className="inline-flex items-center gap-1">
              <span className="text-[10px] text-muted">Closes in</span>
              <Timer closesAt={order.closes_at} className="text-[10px]" />
            </span>
          ) : (
            <span className="text-[10px] font-semibold text-primary-strong">
              Locked
            </span>
          )}
        </div>

        <div className="mt-2 pt-2 border-t border-border">
          <Link
            href={`/group-orders/${order.id}`}
            className={buttonStyles("secondary", "sm", "w-full")}
          >
            Open shared cart →
          </Link>
        </div>
      </div>
    </Card>
  );
}
