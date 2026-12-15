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
import { RestaurantCard } from "@/features/feature-2/components/RestaurantCard";
import type {
  Actor,
  AddressOption,
  DishHit,
  McpConnectionStatus,
  StoreOption,
  Vertical,
} from "@/features/feature-2/lib/types";
import {
  createOrderAction,
  getCommerceContextAction,
  listStoresAction,
  searchDishesAction,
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
  const [address, setAddress] = useState<AddressOption | null | undefined>(
    undefined,
  );
  const [mcp, setMcp] = useState<McpConnectionStatus | null>(null);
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
  const [dishQuery, setDishQuery] = useState("");
  const [dishes, setDishes] = useState<DishHit[]>([]);
  const [dishSearching, setDishSearching] = useState(false);
  const [pickedDish, setPickedDish] = useState<HandoffPrefill | null>(null);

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
      const result = await getCommerceContextAction();
      if (!active) return;
      if (result.ok) {
        const primary = result.data.address;
        setAddress(primary);
        setMcp(result.data.mcp);
        if (primary) {
          setLocation((current) =>
            current === DEMO_CAMPUS.address
              ? `${primary.label}, ${primary.addressLine}`
              : current,
          );
        }
      } else {
        setAddress(null);
        setError(result.error);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (address === undefined) return;
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setStoresLoading(true);
      const result = await listStoresAction(vertical, {
        addressId: address?.id,
      });
      if (!active) return;
      setStoresLoading(false);
      if (!result.ok) {
        setError(result.error);
        setStores([]);
        return;
      }
      setStores(result.data);
      setStoreId((current) => {
        if (current) return current;
        if (handoff?.vertical === vertical) return handoff.storeId;
        return result.data[0]?.id ?? "";
      });
    });
    return () => {
      active = false;
    };
  }, [vertical, handoff, address]);

  const prefill = pickedDish ?? handoff;
  const storeOptions = useMemo(() => {
    const options = [...stores];
    if (
      prefill &&
      prefill.vertical === vertical &&
      !options.some((store) => store.id === prefill.storeId)
    ) {
      options.unshift({
        id: prefill.storeId,
        name: prefill.storeName ?? "Selected restaurant",
        vertical: prefill.vertical,
      });
    }
    return options;
  }, [stores, prefill, vertical]);

  const selectedStore = storeOptions.find((store) => store.id === storeId);
  const prefillMatchesStore =
    prefill !== null && prefill.storeId === storeId && prefill.itemId !== undefined;

  const changeVertical = (next: Vertical) => {
    setVertical(next);
    setStoreId("");
    setPickedDish(null);
    setDishes([]);
    setFeeRupees(next === "food" ? "25" : "19");
    setError(null);
  };

  async function handleDishSearch() {
    const query = dishQuery.trim();
    if (query.length < 2) {
      setError("Enter at least 2 characters to search dishes.");
      return;
    }
    setDishSearching(true);
    setError(null);
    const result = await searchDishesAction({ query, addressId: address?.id });
    setDishSearching(false);
    if (!result.ok) {
      setError(result.error);
      setDishes([]);
      return;
    }
    setDishes(result.data);
  }

  function pickDish(dish: DishHit) {
    setPickedDish({
      storeId: dish.storeId,
      storeName: dish.storeName,
      itemId: dish.itemId,
      itemName: dish.name,
      pricePaise: dish.pricePaise,
      vertical: "food",
    });
    setVertical("food");
    setStoreId(dish.storeId);
    setFeeRupees("25");
    setDishes([]);
    setDishQuery("");
    setError(null);
  }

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
      addressId: address?.id,
      initialItem: prefillMatchesStore && prefill?.itemId
        ? { catalogItemId: prefill.itemId }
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
        actions={
          <>
            {mcp?.mode === "live" ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-pill px-3 py-1 text-[11px] font-semibold ${
                  mcp.connected
                    ? "border-mint/30 bg-mint-soft text-mint"
                    : "border-warning/30 bg-warning/5 text-warning"
                }`}
              >
                <span
                  className={`size-1.5 rounded-pill ${
                    mcp.connected ? "bg-mint" : "bg-warning"
                  }`}
                  aria-hidden="true"
                />
                Swiggy MCP · live{mcp.connected ? " · connected" : " · connect"}
              </span>
            ) : null}
            <LiveBadge mode={live.mode} onRetry={live.retry} />
          </>
        }
      />

      {prefill?.itemId ? (
        <Card className="bg-primary-soft">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-primary-strong">
            {pickedDish ? "Selected from Swiggy search" : "Prefilled from MessPass"}
          </p>
          <p className="mt-1 text-sm font-semibold">
            {prefill.itemName ?? "Selected item"}
            {prefill.pricePaise !== undefined
              ? ` · ${formatPaise(prefill.pricePaise)}`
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

          {address !== undefined ? (
            <div className="rounded-xl border border-border bg-surface-raised p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                Swiggy delivery address
              </p>
              {address ? (
                <>
                  <p className="mt-1 text-sm font-semibold">{address.label}</p>
                  <p className="mt-0.5 text-xs text-muted">{address.addressLine}</p>
                </>
              ) : (
                <p className="mt-1 text-xs text-muted">
                  No saved Swiggy address was returned. Use the common campus
                  address below as the delivery label.
                </p>
              )}
            </div>
          ) : null}

          {vertical === "food" ? (
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  value={dishQuery}
                  onChange={(event) => setDishQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void handleDishSearch();
                    }
                  }}
                  placeholder="Search Swiggy dishes, e.g. paneer roll"
                  aria-label="Search Swiggy dishes"
                  className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm"
                />
                <Button
                  type="button"
                  variant="secondary"
                  disabled={dishSearching}
                  onClick={() => void handleDishSearch()}
                >
                  {dishSearching ? "Searching…" : "Search"}
                </Button>
              </div>
              {dishes.length > 0 ? (
                <ul className="space-y-2">
                  {dishes.map((dish) => (
                    <li key={`${dish.storeId}:${dish.itemId}`}>
                      <button
                        type="button"
                        onClick={() => pickDish(dish)}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-border p-3 text-left hover:border-primary"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">
                            {dish.name}
                          </span>
                          <span className="block truncate text-xs text-muted">
                            {dish.storeName}
                          </span>
                        </span>
                        <span className="text-sm font-semibold">
                          {formatPaise(dish.pricePaise)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <label className="block text-sm">
            <span className="mb-1 block font-medium">
              {vertical === "food" ? "Restaurant" : "Store"}
            </span>
            <div
              role="radiogroup"
              aria-label={vertical === "food" ? "Select a restaurant" : "Select a store"}
              className="grid gap-2"
            >
              {storeOptions.map((store) => (
                <RestaurantCard
                  key={store.id}
                  store={store}
                  selected={storeId === store.id}
                  onSelect={() => setStoreId(store.id)}
                />
              ))}
            </div>
            <span className="mt-1 block text-xs text-muted">
              This order is bound to exactly one {vertical === "food" ? "restaurant" : "store"}.{vertical === "food" ? " Pick one Swiggy restaurant for the whole group." : ""}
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
