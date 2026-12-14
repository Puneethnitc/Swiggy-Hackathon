"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { DEMO_CAMPUS } from "@/shared/config/demo";
import { formatPaise, rupeesToPaise } from "@/shared/lib/money";
import { Button, buttonStyles } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { ErrorState } from "@/shared/ui/primitives/error-state";
import { FeatureHeader } from "@/features/feature-2/components/feature-header";
import { LiveBadge } from "@/features/feature-2/components/live-badge";
import { useLiveSync } from "@/features/feature-2/hooks/use-live-sync";
import {
  DEFAULT_TIMER_MINUTES,
  TIMER_OPTIONS,
} from "@/features/feature-2/lib/fixtures";
import { parseHandoff, type HandoffPrefill } from "@/features/feature-2/lib/handoff";
import type { Actor, StoreOption, Vertical } from "@/features/feature-2/lib/types";
import {
  createOrderAction,
  listStoresAction,
} from "@/features/feature-2/server/actions";

export function CreateOrder({
  actor,
  onCreated,
}: {
  actor: Actor;
  onCreated: (orderId: string) => void;
}) {
  const [handoff, setHandoff] = useState<HandoffPrefill | null>(null);
  const [vertical, setVertical] = useState<Vertical>("food");
  const [stores, setStores] = useState<StoreOption[]>([]);
  const [storesLoading, setStoresLoading] = useState(true);
  const [storeId, setStoreId] = useState("");
  const [location, setLocation] = useState<string>(DEMO_CAMPUS.address);
  const [timerMinutes, setTimerMinutes] = useState<number>(
    DEFAULT_TIMER_MINUTES,
  );
  const [feeRupees, setFeeRupees] = useState("25");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{
    orderId: string;
    warning: string;
  } | null>(null);

  const live = useLiveSync({
    campusId: actor.campusId,
    onChange: useCallback(() => undefined, []),
  });

  useEffect(() => {
    void Promise.resolve().then(() => {
      setHandoff(parseHandoff(window.location.search));
    });
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setStoresLoading(true);
      const result = await listStoresAction(vertical);
      if (!active) return;
      setStoresLoading(false);
      if (!result.ok) {
        setError(result.error);
        setStores([]);
        return;
      }
      setStores(result.data);
      setStoreId((current) => {
        if (current && result.data.some((store) => store.id === current)) {
          return current;
        }
        if (handoff?.vertical === vertical) return handoff.storeId;
        return result.data[0]?.id ?? "";
      });
    });
    return () => {
      active = false;
    };
  }, [vertical, handoff]);

  const storeOptions = useMemo(() => {
    const options = [...stores];
    if (
      handoff &&
      handoff.vertical === vertical &&
      !options.some((store) => store.id === handoff.storeId)
    ) {
      options.unshift({
        id: handoff.storeId,
        name: handoff.storeName ?? "MessPass store",
        vertical: handoff.vertical,
      });
    }
    return options;
  }, [stores, handoff, vertical]);

  const selectedStore = storeOptions.find((store) => store.id === storeId);
  const handoffMatchesStore =
    handoff !== null && handoff.storeId === storeId && handoff.itemId !== undefined;

  const changeVertical = (next: Vertical) => {
    setVertical(next);
    setFeeRupees(next === "food" ? "25" : "19");
    setError(null);
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!selectedStore) {
      setError("Pick a store first.");
      return;
    }
    if (location.trim().length < 5) {
      setError("Enter a delivery location with at least 5 characters.");
      return;
    }
    const feeValue = Number(feeRupees);
    if (!Number.isFinite(feeValue) || feeValue < 0) {
      setError("Enter a valid delivery fee estimate in rupees.");
      return;
    }
    let deliveryFeePaise: number;
    try {
      deliveryFeePaise = rupeesToPaise(feeValue);
    } catch {
      setError("Delivery fee must be a valid rupee amount.");
      return;
    }

    setSubmitting(true);
    const result = await createOrderAction({
      vertical,
      storeId: selectedStore.id,
      storeName: selectedStore.name,
      deliveryLocation: location.trim(),
      timerMinutes,
      deliveryFeePaise,
      initialItem: handoffMatchesStore && handoff?.itemId
        ? { catalogItemId: handoff.itemId }
        : undefined,
    });
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    void live.notify(result.data.orderId);
    if (result.data.warning) {
      setCreated({ orderId: result.data.orderId, warning: result.data.warning });
      return;
    }
    onCreated(result.data.orderId);
  }

  if (created) {
    return (
      <div className="space-y-5">
        <FeatureHeader
          actor={actor}
          title="Order created"
          subtitle="Your group order is live on the campus feed."
          backHref="/group-orders"
          backLabel="Campus orders"
        />
        <Card className="bg-mint-soft">
          <p className="text-sm font-semibold text-mint">
            Order created with a notice
          </p>
          <p className="mt-2 text-sm text-muted">{created.warning}</p>
          <Link
            href={`/group-orders/${created.orderId}`}
            className={buttonStyles("primary", "md", "mt-4")}
          >
            Open the shared cart →
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <FeatureHeader
        actor={actor}
        title="Start a group order"
        subtitle="One store, one shared cart. Students on your campus can join without a link."
        backHref="/group-orders"
        backLabel="Campus orders"
        actions={<LiveBadge mode={live.mode} onRetry={live.retry} />}
      />

      {handoff?.itemId ? (
        <Card className="bg-primary-soft">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-strong">
            Prefilled from MessPass
          </p>
          <p className="mt-1 text-sm font-semibold">
            {handoff.itemName ?? "Selected item"}
            {handoff.pricePaise !== undefined
              ? ` · ${formatPaise(handoff.pricePaise)}`
              : ""}
          </p>
          <p className="mt-1 text-xs text-muted">
            The store catalog price is used when the order is created. Change the
            store and the prefilled item is skipped safely.
          </p>
        </Card>
      ) : null}

      {error ? (
        <ErrorState
          title="Could not create the order"
          description={error}
          action={
            <Button variant="secondary" onClick={() => setError(null)}>
              Dismiss
            </Button>
          }
        />
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Card className="space-y-4">
          <div>
            <p className="text-sm font-semibold">Vertical</p>
            <div className="mt-2 flex gap-2">
              {(["food", "instamart"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={vertical === option}
                  onClick={() => changeVertical(option)}
                  className={
                    vertical === option
                      ? "rounded-pill bg-ink px-4 py-2 text-sm font-semibold text-white"
                      : "rounded-pill border border-border bg-surface-raised px-4 py-2 text-sm font-semibold text-muted"
                  }
                >
                  {option === "food" ? "Food" : "Instamart"}
                </button>
              ))}
            </div>
          </div>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">
              {vertical === "food" ? "Restaurant" : "Store"}
            </span>
            <select
              value={storeId}
              onChange={(event) => setStoreId(event.target.value)}
              disabled={storesLoading}
              required
              className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm"
            >
              {storeOptions.map((store) => (
                <option key={store.id} value={store.id}>
                  {store.name}
                  {store.etaMinutes ? ` · ${store.etaMinutes} min` : ""}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs text-muted">
              This order is bound to exactly one {vertical === "food" ? "restaurant" : "store"}.
            </span>
          </label>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">Delivery location</span>
            <textarea
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              rows={2}
              required
              className="w-full rounded-xl border border-border bg-surface-raised px-3 py-2 text-sm"
            />
            <span className="mt-1 block text-xs text-muted">
              Use the common campus address so everyone can collect together.
            </span>
          </label>

          <div>
            <p className="text-sm font-medium">Timer</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {TIMER_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={timerMinutes === option}
                  onClick={() => setTimerMinutes(option)}
                  className={
                    timerMinutes === option
                      ? "rounded-pill bg-primary px-4 py-2 text-sm font-semibold text-white"
                      : "rounded-pill border border-border bg-surface-raised px-4 py-2 text-sm font-semibold text-muted"
                  }
                >
                  {option} min
                </button>
              ))}
            </div>
            <span className="mt-1 block text-xs text-muted">
              Default is 20 minutes. The database clock is authoritative for the lock.
            </span>
          </div>

          <label className="block text-sm">
            <span className="mb-1 block font-medium">
              Estimated delivery fee (₹)
            </span>
            <input
              value={feeRupees}
              onChange={(event) => setFeeRupees(event.target.value)}
              inputMode="decimal"
              required
              className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm"
            />
            <span className="mt-1 block text-xs text-muted">
              Stored as integer paise and split equally. Swiggy&apos;s final
              delivery charge may differ and is shown at checkout.
            </span>
          </label>
        </Card>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" disabled={submitting || storesLoading}>
            {submitting ? "Creating…" : "Create order"}
          </Button>
          <Link href="/group-orders" className={buttonStyles("ghost", "lg")}>
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}
