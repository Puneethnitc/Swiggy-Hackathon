"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, buttonStyles } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { FeatureHeader } from "@/features/feature-2/components/feature-header";
import { AddressForm } from "@/features/feature-2/components/address-form";
import { LiveBadge } from "@/features/feature-2/components/live-badge";
import { useLiveSync } from "@/features/feature-2/hooks/use-live-sync";
import { TIMER_OPTIONS } from "@/features/feature-2/lib/fixtures";
import { formatDeliveryWithGroupName } from "@/features/feature-2/lib/group-label";
import { parseHandoff } from "@/features/feature-2/lib/handoff";
import { cn } from "@/shared/lib/cn";
import { RestaurantCard } from "@/features/feature-2/components/RestaurantCard";
import type {
  Actor,
  AddressOption,
  McpConnectionStatus,
  StoreOption,
  Vertical,
} from "@/features/feature-2/lib/types";
import {
  createOrderAction,
  getCommerceContextAction,
  listStoresAction,
} from "@/features/feature-2/server/actions";

export function CreateOrder({
  actor,
  onCreated,
}: {
  actor: Actor;
  onCreated: (orderId: string) => void;
}) {
  const [address, setAddress] = useState<AddressOption | null | undefined>(
    undefined,
  );
  const [mcp, setMcp] = useState<McpConnectionStatus | null>(null);
  const [addressState, setAddressState] = useState<
    "ok" | "empty" | "error" | undefined
  >(undefined);
  const [vertical, setVertical] = useState<Vertical>("food");
  const [verticalReady, setVerticalReady] = useState(false);
  const [stores, setStores] = useState<StoreOption[]>([]);
  const [storesLoading, setStoresLoading] = useState(true);
  const [storeId, setStoreId] = useState("");
  const [groupName, setGroupName] = useState("");
  // Seeded from the Swiggy MCP address once the commerce context loads — never
  // from a hardcoded campus address.
  const [location, setLocation] = useState<string>("");
  const [timerMinutes, setTimerMinutes] = useState<number>(20);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null | undefined>(undefined);
  const [commerceLoading, setCommerceLoading] = useState(true);
  const [oauthResult, setOauthResult] = useState<
    { ok: boolean; message: string } | null
  >(null);

  const live = useLiveSync({
    campusId: actor.campusId,
    onChange: useCallback(() => undefined, []),
  });

  // Load commerce context (address + MCP mode)
  const loadCommerceContext = useCallback(async () => {
    setCommerceLoading(true);
    setError(null);
    const result = await getCommerceContextAction();
    setCommerceLoading(false);
    if (result.ok) {
      const primary = result.data.address;
      setAddress(primary);
      setAddressState(result.data.addressState);
      setMcp(result.data.mcp);
      if (primary) {
        setLocation(`${primary.label}, ${primary.addressLine}`);
      }
    } else {
      setAddress(null);
      setMcp(null);
      setError(result.error);
    }
  }, []);

  // One-time boot: surface the Swiggy OAuth redirect result
  // (?swiggy=connected|error) from the callback, then load the commerce
  // context. The ref guard keeps React Strict Mode's dev double-mount from
  // issuing duplicate getCommerceContextAction calls (which hammered Swiggy
  // and triggered the 429 storm). The OAuth callback is a full browser
  // redirect, so a fresh connect remounts this component and re-runs boot.
  const bootedRef = useRef(false);
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const paramVertical = params.get("vertical");
    const handoff = parseHandoff(window.location.search);
    const initialVertical: Vertical =
      paramVertical === "instamart" || handoff?.vertical === "instamart"
        ? "instamart"
        : "food";
    setVertical(initialVertical);
    setVerticalReady(true);
    const swiggy = params.get("swiggy");
    if (swiggy) {
      const reason = params.get("reason");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setOauthResult({
        ok: swiggy === "connected",
        message:
          swiggy === "connected"
            ? initialVertical === "instamart"
              ? "Swiggy connected. Loading Instamart…"
              : "Swiggy connected. Loading live restaurants…"
            : `Swiggy connection failed${reason ? `: ${reason}` : ""}. Please retry.`,
      });
      params.delete("swiggy");
      params.delete("reason");
      const nextSearch = params.toString();
      window.history.replaceState(
        {},
        "",
        nextSearch ? `${window.location.pathname}?${nextSearch}` : window.location.pathname,
      );
    }
    void loadCommerceContext();
  }, [loadCommerceContext]);

  // Load Food restaurants or the Instamart store for the resolved address.
  // Keyed on address + vertical — auto-selecting a store never re-fetches.
  useEffect(() => {
    if (!verticalReady || address === undefined) return;
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setStoresLoading(true);
      setError(null);
      const result = await listStoresAction(vertical, {
        addressId: address?.id,
      });
      if (!active) return;
      setStoresLoading(false);
      if (!result.ok) {
        setError(result.error);
        setStores([]);
        setStoreId("");
        return;
      }
      setStores(result.data);
      setStoreId((current) =>
        result.data.some((store) => store.id === current)
          ? current
          : result.data[0]?.id || "",
      );
    });
    return () => {
      active = false;
    };
  }, [address, vertical, verticalReady]);

  const isInstamart = vertical === "instamart";
  const selectedStore = stores.find((store) => store.id === storeId);

  function handleVerticalChange(nextVertical: Vertical) {
    if (nextVertical === vertical) return;
    setVertical(nextVertical);
    setStoreId("");
    setStores([]);
    setStoresLoading(true);
    setError(null);
  }

  async function handleSubmit() {
    setError(null);
    if (!selectedStore) {
      setError(
        isInstamart
          ? "Pick an Instamart store first."
          : "Pick a restaurant first.",
      );
      return;
    }
    if (location.trim().length < 5) {
      setError("Enter a delivery location.");
      return;
    }

    setSubmitting(true);
    const result = await createOrderAction({
      vertical,
      storeId: selectedStore.id,
      storeName: selectedStore.name,
      deliveryLocation: formatDeliveryWithGroupName(groupName, location),
      timerMinutes,
      deliveryFeePaise: 2500,
      addressId: address?.id,
    });
    setSubmitting(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    void live.notify(result.data.orderId);
    onCreated(result.data.orderId);
  }

  async function handleRetry() {
    setError(null);
    setStoresLoading(true);
    // Pass the address id when we have one; otherwise the server resolves the
    // saved address itself (resolveAddressId), so Retry works either way.
    const result = await listStoresAction(vertical, {
      addressId: address?.id,
    });
    setStoresLoading(false);
    if (!result.ok) {
      setError(result.error);
      setStores([]);
      return;
    }
    setStores(result.data);
    if (result.data.length > 0 && !storeId) {
      setStoreId(result.data[0].id);
    }
  }

  return (
    <div className="space-y-5">
      <FeatureHeader
        actor={actor}
        title={
          isInstamart
            ? "Start an Instamart group order"
            : "Start a group order"
        }
        subtitle={
          isInstamart
            ? "One shared Instamart cart for groceries and essentials. Everyone joins and adds items together."
            : "Pick one Swiggy restaurant. Everyone joins this group and adds dishes from it."
        }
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
                {mcp.connected ? "Swiggy connected" : "Swiggy connect"}
              </span>
            ) : null}
            {mcp?.mode === "live" && !mcp.connected ? (
              <Link
                href="/api/auth/swiggy/connect"
                className="inline-flex min-h-9 items-center rounded-pill bg-primary px-4 text-sm font-semibold text-white"
              >
                Connect Swiggy
              </Link>
            ) : null}
            <LiveBadge mode={live.mode} onRetry={live.retry} />
          </>
        }
      />

      {oauthResult ? (
        <div
          className={`rounded-xl border p-4 ${
            oauthResult.ok
              ? "border-mint/30 bg-mint-soft"
              : "border-warning/30 bg-warning/5"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p
              className={`text-sm font-semibold ${
                oauthResult.ok ? "text-mint" : "text-warning"
              }`}
            >
              {oauthResult.message}
            </p>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOauthResult(null)}
            >
              Dismiss
            </Button>
          </div>
        </div>
      ) : null}

      {commerceLoading ? (
        <div className="space-y-2">
          <div className="h-8 w-48 rounded-xl bg-surface-raised animate-pulse" />
        </div>
      ) : null}

      {error && mcp?.mode === "live" && mcp.connected !== true ? (
        <div className="rounded-xl border border-warning/30 bg-warning/5 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-warning">Swiggy not connected</span>
            <Link href="/api/auth/swiggy/connect" className={buttonStyles("ghost", "sm")}>
              Connect Swiggy
            </Link>
          </div>
          <p className="mt-1 text-xs text-warning">
            Connect your Swiggy account to see live restaurants and place real orders.
          </p>
        </div>
      ) : null}

      {error && !(mcp?.mode === "live" && mcp.connected !== true) ? (
        <div className="rounded-xl border border-border/30 bg-surface-raised p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-ink">Could not load Swiggy data</p>
              <p className="mt-0.5 text-xs text-muted">{error}</p>
            </div>
            <div className="flex gap-2 mt-2">
              <Button variant="secondary" size="sm" onClick={loadCommerceContext}>
                Retry
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setError(null)}>
                Dismiss
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Connected and Swiggy genuinely has no saved address: ask for it here,
          where it is needed, and save it to the Swiggy account via MCP. */}
      {!commerceLoading && addressState === "empty" && mcp?.connected ? (
        <AddressForm
          defaultName={actor.displayName}
          onCreated={() => void loadCommerceContext()}
        />
      ) : null}

      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {(["food", "instamart"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={vertical === option}
              onClick={() => handleVerticalChange(option)}
              className={cn(
                "min-h-9 rounded-pill px-4 py-1.5 text-xs font-bold transition-colors",
                vertical === option
                  ? option === "instamart"
                    ? "bg-mint text-white shadow-sm"
                    : "bg-primary text-white shadow-sm"
                  : "border border-border bg-surface-raised text-muted hover:border-primary/40 hover:text-ink",
              )}
            >
              {option === "food" ? "Food delivery" : "Instamart"}
            </button>
          ))}
        </div>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
            {isInstamart ? "Instamart store" : "Pick a restaurant"}
          </p>
          <p className="mt-1 text-xs text-muted">
            {isInstamart
              ? "Everyone joins this shared cart and adds groceries and snacks from Instamart."
              : "One restaurant for the whole group. Everyone adds dishes from it."}
          </p>
        </div>

        {storesLoading ? (
          <div className="space-y-2">
            <div className="h-24 w-full rounded-xl bg-surface-raised animate-pulse" />
            <div className="h-24 w-3/4 rounded-xl bg-surface-raised animate-pulse" />
          </div>
        ) : stores.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-6 text-center">
            {error ? (
              <>
                <p className="text-sm text-muted">{error}</p>
                {mcp?.mode === "live" && !mcp.connected ? (
                  <Link
                    href="/api/auth/swiggy/connect"
                    className={buttonStyles("ghost", "sm", "mt-3")}
                  >
                    Connect Swiggy
                  </Link>
                ) : null}
                <Button
                  variant="secondary"
                  size="sm"
                  className="mt-3"
                  onClick={handleRetry}
                >
                  Retry
                </Button>
              </>
            ) : mcp?.mode === "live" && !mcp.connected ? (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-warning">
                  Connect Swiggy to see restaurants
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  Live mode requires a Swiggy connection to load restaurants.
                </p>
                <Link
                  href="/api/auth/swiggy/connect"
                  className={buttonStyles("ghost", "sm", "mt-3")}
                >
                  Connect Swiggy
                </Link>
              </div>
            ) : (
              <p className="text-sm text-muted">
                {isInstamart
                  ? "No Instamart store available near this address right now."
                  : "No Swiggy restaurants found near this address right now."}
              </p>
            )}
          </div>
        ) : (
          <div
            role="radiogroup"
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {stores.map((store) => (
              <RestaurantCard
                key={store.id}
                store={store}
                selected={storeId === store.id}
                onSelect={() => setStoreId(store.id)}
              />
            ))}
          </div>
        )}

        <label className="block text-sm">
          <span className="mb-1 block font-medium">
            Group name <span className="text-muted">(optional)</span>
          </span>
          <input
            value={groupName}
            onChange={(event) => setGroupName(event.target.value)}
            maxLength={60}
            placeholder={
              isInstamart
                ? "e.g. Block B Snacks & Cold Drinks"
                : "e.g. Block B Late Night Biryani"
            }
            className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm outline-none focus:border-primary"
          />
          <span className="mt-1 block text-xs text-muted">
            Shown on the campus map and group list so friends can spot it fast.
          </span>
        </label>

        <label className="block text-sm">
          <span className="mb-1 block font-medium">
            Delivery location
          </span>
          <textarea
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            rows={2}
            required
            placeholder={
              commerceLoading
                ? "Loading your Swiggy address…"
                : "Connect Swiggy to load your saved address"
            }
            className="w-full rounded-xl border border-border bg-surface-raised px-3 py-2 text-sm"
          />
          <span className="mt-1 block text-xs text-muted">
            Auto-filled from your Swiggy address — members collect there.
          </span>
        </label>

        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
            Timer
          </p>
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
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          size="lg"
          disabled={submitting || storesLoading || !selectedStore}
          onClick={handleSubmit}
        >
          {submitting
            ? "Creating…"
            : isInstamart
              ? "Create Instamart group order"
              : "Create group order"}
        </Button>
        <Link href="/group-orders" className={buttonStyles("ghost", "lg")}>
          Cancel
        </Link>
      </div>
    </div>
  );
}
