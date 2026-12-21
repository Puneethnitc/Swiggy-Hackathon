"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatPaise } from "@/shared/lib/money";
import { cn } from "@/shared/lib/cn";
import { Button, buttonStyles } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { EmptyState } from "@/shared/ui/primitives/empty-state";
import { ErrorState } from "@/shared/ui/primitives/error-state";
import { Skeleton } from "@/shared/ui/primitives/skeleton";
import { Timer } from "@/shared/ui/primitives/timer";
import { LiveBadge } from "@/features/feature-2/components/live-badge";
import { OrderRadar } from "@/features/feature-2/components/order-radar";
import { StatusPill, VerticalPill } from "@/features/feature-2/components/status-pill";
import { useLiveSync } from "@/features/feature-2/hooks/use-live-sync";
import { splitGroupLabel } from "@/features/feature-2/lib/group-label";
import { fetchDiscovery } from "@/features/feature-2/lib/queries";
import type {
  Actor,
  DiscoveryEntry,
  Vertical,
} from "@/features/feature-2/lib/types";
import { sweepExpiredAction } from "@/features/feature-2/server/actions";

type VerticalFilter = "all" | Vertical;

function FoodIcon({ className = "size-6" }: { className?: string }) {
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
      <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
      <path d="M7 2v20" />
      <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
    </svg>
  );
}

function BagIcon({ className = "size-6" }: { className?: string }) {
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
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  );
}

function RefreshIcon({ className = "size-4" }: { className?: string }) {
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
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </svg>
  );
}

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

  const totalMembers = useMemo(
    () => visible.reduce((sum, entry) => sum + entry.memberCount, 0),
    [visible],
  );

  const createHref =
    vertical === "instamart"
      ? "/group-orders/new?vertical=instamart"
      : "/group-orders/new";

  return (
    <div className="space-y-6">
      {/* Header row */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Group Orders
            </h1>
            <LiveBadge mode={live.mode} onRetry={live.retry} />
          </div>
          <p className="text-sm text-muted">
            Spot live carts on {actor.campusName}, hop in, and split the
            delivery fee automatically.
          </p>
        </div>

        <Link
          href={createHref}
          className={buttonStyles("primary", "md")}
        >
          {vertical === "instamart"
            ? "+ Start Instamart group order"
            : "+ Start a group order"}
        </Link>
      </header>

      {/* Interactive Campus Radar Scanner */}
      <OrderRadar
        entries={visible}
        campusName={actor.campusName}
        createHref={createHref}
      />

      {/* Filters & quick stats */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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
              className={cn(
                "min-h-9 rounded-pill px-4 py-1.5 text-xs font-bold transition-colors",
                vertical === option
                  ? "bg-primary text-white shadow-sm"
                  : "border border-border bg-surface-raised text-muted hover:border-primary/40 hover:text-ink",
              )}
            >
              {option === "all"
                ? "All orders"
                : option === "food"
                  ? "Food"
                  : "Instamart"}
            </button>
          ))}

          <select
            aria-label="Filter by store"
            value={storeId}
            onChange={(event) => setStoreId(event.target.value)}
            className="min-h-9 rounded-pill border border-border bg-surface-raised px-3.5 text-xs font-semibold text-ink outline-none focus:border-primary"
          >
            <option value="all">All stores</option>
            {storeOptions.map((store) => (
              <option key={store.id} value={store.id}>
                {store.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-muted">
            {visible.length} active · {totalMembers} student
            {totalMembers === 1 ? "" : "s"}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void load()}
            disabled={loading}
          >
            <RefreshIcon className={cn("size-3.5", loading && "animate-spin")} />
            Refresh
          </Button>
        </div>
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-52 w-full rounded-2xl" />
          ))}
        </div>
      ) : null}

      {!loading && !error && visible.length === 0 ? (
        <EmptyState
          title="No active orders on this campus yet"
          description="Start the first one — it will light up on the radar above so nearby students can join without a link."
          action={
            <Link href={createHref} className={buttonStyles("primary", "md")}>
              {vertical === "instamart"
                ? "Create the first Instamart order"
                : "Create the first order"}
            </Link>
          }
        />
      ) : null}

      {visible.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((entry) => (
            <OrderCard key={entry.order.id} entry={entry} />
          ))}
        </div>
      ) : null}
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
  const isFood = order.vertical === "food";
  const { groupName, location } = splitGroupLabel(
    order.delivery_location,
    order.store_name,
  );
  const estimatedSharePaise = Math.round(
    order.delivery_fee_paise / Math.max(1, memberCount + 1),
  );

  return (
    <Card className="flex h-full flex-col justify-between gap-4 p-5 transition-colors hover:border-primary/40">
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <span
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-2xl",
              isFood
                ? "bg-primary-soft text-primary"
                : "bg-mint-soft text-mint",
            )}
          >
            {isFood ? <FoodIcon className="size-5" /> : <BagIcon className="size-5" />}
          </span>
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <VerticalPill vertical={order.vertical} />
            <StatusPill status={order.status} />
          </div>
        </div>

        <div className="space-y-1">
          <h3 className="truncate text-base font-bold text-ink">
            {groupName || order.store_name}
          </h3>
          {groupName ? (
            <p className="truncate text-xs font-medium text-ink/80">
              {order.store_name}
            </p>
          ) : null}
          <p className="truncate text-xs text-muted">{location}</p>
          <p className="text-xs text-muted">
            Hosted by <span className="font-semibold text-ink">{hostName}</span>
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 rounded-xl bg-surface p-2.5 text-center">
          <div>
            <p className="text-sm font-extrabold text-ink">{memberCount}</p>
            <p className="text-[10px] text-muted">Joined</p>
          </div>
          <div>
            <p className="text-sm font-extrabold text-ink">{itemCount}</p>
            <p className="text-[10px] text-muted">Items</p>
          </div>
          <div>
            <p className="text-sm font-extrabold text-mint">
              {formatPaise(estimatedSharePaise)}
            </p>
            <p className="text-[10px] text-muted">Fee share</p>
          </div>
        </div>
      </div>

      <div className="space-y-3 border-t border-border pt-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="text-muted">
            Cart <strong className="text-ink">{formatPaise(subtotalPaise)}</strong>
          </span>
          {isOpen ? (
            <span className="inline-flex items-center gap-1">
              <span className="text-muted">Closes in</span>
              <Timer closesAt={order.closes_at} className="font-bold text-ink" />
            </span>
          ) : (
            <span className="font-semibold text-primary-strong">Locked</span>
          )}
        </div>

        <Link
          href={`/group-orders/${order.id}`}
          className={buttonStyles("primary", "sm", "w-full")}
        >
          {isOpen ? "Join shared cart" : "View order"}
        </Link>
      </div>
    </Card>
  );
}
