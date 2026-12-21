"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatPaise } from "@/shared/lib/money";
import { formatIst } from "@/shared/lib/time";
import { Avatar } from "@/shared/ui/primitives/avatar";
import { Button, buttonStyles } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { EmptyState } from "@/shared/ui/primitives/empty-state";
import { ErrorState } from "@/shared/ui/primitives/error-state";
import { Skeleton } from "@/shared/ui/primitives/skeleton";
import { Timer } from "@/shared/ui/primitives/timer";
import { CatalogSheet } from "@/features/feature-2/components/catalog-sheet";
import { CartDrawer } from "@/features/feature-2/components/CartDrawer";
import { FeatureHeader } from "@/features/feature-2/components/feature-header";
import { TrackingStepper } from "@/features/feature-2/components/TrackingStepper";
import { LiveBadge } from "@/features/feature-2/components/live-badge";
import { StatusPill, VerticalPill } from "@/features/feature-2/components/status-pill";
import { useLiveSync } from "@/features/feature-2/hooks/use-live-sync";
import {
  buildOrderSplit,
  groupItemsByMember,
  sortMembers,
} from "@/features/feature-2/lib/cart";
import { fetchOrderSnapshot } from "@/features/feature-2/lib/queries";
import { isPastClosesAt } from "@/features/feature-2/lib/rules";
import type {
  Actor,
  CombinedOrderReview,
  ItemRow,
  OrderSnapshot,
  PlaceOrderResult,
  McpConnectionStatus,
  TrackingResult,
  Vertical,
} from "@/features/feature-2/lib/types";
import {
  cancelOrderAction,
  changeItemQtyAction,
  getMcpConnectionStatusAction,
  joinOrderAction,
  leaveOrderAction,
  lockOrderAction,
  markPaidAction,
  placeOrderAction,
  reviewCombinedOrderAction,
  trackOrderAction,
} from "@/features/feature-2/server/actions";

type ActionOutcome = { ok: boolean; error?: string };

function displayOrderReference(orderId: string | null): string {
  if (!orderId) return "—";
  return orderId
    .replace(/^mock_food_order_/, "FOOD-")
    .replace(/^mock_instamart_order_/, "IM-");
}

export function OrderDetail({
  actor,
  orderId,
  onExit,
}: {
  actor: Actor;
  orderId: string;
  onExit: () => void;
}) {
  const [snapshot, setSnapshot] = useState<OrderSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [allowUnpaid, setAllowUnpaid] = useState(false);
  const [placeResult, setPlaceResult] = useState<PlaceOrderResult | null>(null);
  const [cartReview, setCartReview] = useState<CombinedOrderReview | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [tracking, setTracking] = useState<TrackingResult | null>(null);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [mcpConnection, setMcpConnection] =
    useState<McpConnectionStatus | null>(null);
  const lockRequested = useRef(false);

  const load = useCallback(async () => {
    try {
      const next = await fetchOrderSnapshot(orderId);
      setSnapshot(next);
      setError(
        next
          ? null
          : "This order is not visible on your campus, or it no longer exists.",
      );
      const status = await getMcpConnectionStatusAction();
      if (status.ok) setMcpConnection(status.data);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load this order.",
      );
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  const live = useLiveSync({
    campusId: actor.campusId,
    orderId,
    onChange: load,
  });
  const { notify } = live;

  useEffect(() => {
    void Promise.resolve().then(() => {
      void load();
    });
  }, [load]);

  useEffect(() => {
    const refresh = () => void load();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  const order = snapshot?.order;
  const members = useMemo(() => snapshot?.members ?? [], [snapshot]);
  const items = useMemo(() => snapshot?.items ?? [], [snapshot]);

  const lockNow = useCallback(() => {
    if (lockRequested.current) return;
    lockRequested.current = true;
    void lockOrderAction(orderId).then((result) => {
      if (!result.ok) lockRequested.current = false;
      void load();
      void notify(orderId);
    });
  }, [orderId, load, notify]);

  useEffect(() => {
    if (!order) return;
    if (order.status !== "OPEN") return;
    if (!isPastClosesAt(order.closes_at)) return;
    lockNow();
  }, [order, lockNow]);

  const placedOrderId =
    order && (order.status === "PLACED" || order.status === "COMPLETED")
      ? order.swiggy_order_id
      : null;
  const trackingTerminal =
    tracking?.delivered === true || tracking?.cancelled === true;

  useEffect(() => {
    if (!placedOrderId || trackingTerminal) return;
    let active = true;
    let timer: number | undefined;
    // Chain the next poll after the previous request completes so a slow
    // tracking call can never overlap with the next one.
    const schedule = (delayMs: number) => {
      if (!active) return;
      timer = window.setTimeout(() => void refresh(), delayMs);
    };
    const refresh = async () => {
      if (!active) return;
      const result = await trackOrderAction(orderId);
      if (!active) return;
      if (result.ok) {
        setTracking(result.data);
        setTrackingError(null);
        const intervalSec = result.data.pollIntervalSec ?? 15;
        schedule(Math.max(10, intervalSec) * 1000);
      } else {
        setTrackingError(result.error);
        schedule(15_000);
      }
    };
    void refresh();
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [orderId, placedOrderId, trackingTerminal]);

  const split = useMemo(() => {
    if (!order || members.length === 0) return null;
    try {
      return buildOrderSplit({
        members,
        items,
        hostId: order.host_id,
        deliveryFeePaise: order.delivery_fee_paise,
      });
    } catch {
      return null;
    }
  }, [order, members, items]);

  const shareByUser = useMemo(() => {
    const map = new Map<
      string,
      { subtotalPaise: number; sharePaise: number; isHost: boolean }
    >();
    for (const member of split?.members ?? []) {
      map.set(member.userId, {
        subtotalPaise: member.subtotalPaise,
        sharePaise: member.sharePaise,
        isHost: member.isHost,
      });
    }
    return map;
  }, [split]);

  const itemsByMember = useMemo(() => groupItemsByMember(items), [items]);
  const sortedMembers = useMemo(() => sortMembers(members), [members]);

  if (loading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <ErrorState
        title="Order unavailable"
        description={error ?? "That order does not exist."}
        action={
          <Link href="/group-orders" className={buttonStyles("primary", "md")}>
            Back to campus orders
          </Link>
        }
      />
    );
  }

  const me = members.find((member) => member.user_id === actor.profileId);
  const isHost = order.host_id === actor.profileId;
  const isOpen = order.status === "OPEN" && !isPastClosesAt(order.closes_at);
  const isLocked = order.status === "LOCKED";
  const isPlaced = order.status === "PLACED";
  const isCancelled = order.status === "CANCELLED";
  const unpaid = sortedMembers.filter((member) => !member.paid_at);
  const confirmedMembers = sortedMembers.filter((member) => member.paid_at);
  const canPlaceNow =
    isLocked && items.length > 0 && (unpaid.length === 0 || allowUnpaid);
  const canReviewNow = isLocked && items.length > 0;

  async function run(
    label: string,
    action: () => Promise<ActionOutcome>,
    after?: () => void,
  ): Promise<boolean> {
    setBusy(label);
    setActionError(null);
    const result = await action();
    setBusy(null);
    if (!result.ok) {
      setActionError(result.error ?? "That action failed.");
      return false;
    }
    await load();
    void notify(orderId);
    after?.();
    return true;
  }

  async function handleLeave() {
    if (
      !window.confirm(
        "Leave this order? Your cart lines will be removed and the split recalculates.",
      )
    ) {
      return;
    }
    const ok = await run("leave", () => leaveOrderAction(orderId));
    if (ok) onExit();
  }

  async function handleCancel() {
    if (
      !window.confirm(
        "Cancel this group order? Members cannot add or pay after cancellation.",
      )
    ) {
      return;
    }
    await run("cancel", () => cancelOrderAction(orderId));
  }

  async function changeQty(item: ItemRow, delta: number) {
    setBusy(`qty:${item.id}`);
    setActionError(null);
    const result = await changeItemQtyAction({
      orderId,
      catalogItemId: item.catalog_item_id,
      delta,
    });
    setBusy(null);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    await load();
    void notify(orderId);
  }

  async function changeQtyItem(catalogItemId: string, delta: number) {
    setBusy(`qty:${catalogItemId}`);
    setActionError(null);
    const result = await changeItemQtyAction({
      orderId,
      catalogItemId,
      delta,
    });
    setBusy(null);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    await load();
    void notify(orderId);
  }

  async function addItem(catalogItemId: string) {
    setBusyItemId(catalogItemId);
    setActionError(null);
    const result = await changeItemQtyAction({
      orderId,
      catalogItemId,
      delta: 1,
    });
    setBusyItemId(null);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    await load();
    void notify(orderId);
  }

  async function handleReview() {
    setBusy("review");
    setReviewError(null);
    setCartReview(null);
    const result = await reviewCombinedOrderAction(orderId);
    setBusy(null);
    if (!result.ok) {
      setReviewError(result.error);
      return;
    }
    setCartReview(result.data);
  }

  async function handleConfirmPlace() {
    setBusy("place");
    setActionError(null);
    const result = await placeOrderAction({ orderId, allowUnpaid });
    setBusy(null);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }
    setCartReview(null);
    setPlaceResult(result.data);
    await load();
    void notify(orderId);
  }

  const memberName = (userId: string) =>
    snapshot?.profiles[userId] ?? "Campus student";

  return (
    <div className="space-y-5">
      <FeatureHeader
        actor={actor}
        title={order.store_name}
        subtitle={`${order.delivery_location} · ${order.vertical === "instamart" ? "Instamart" : "Food"}`}
        backHref="/group-orders"
        backLabel="Campus orders"
        actions={<LiveBadge mode={live.mode} onRetry={live.retry} />}
      />

      <div className="flex flex-wrap items-center gap-2">
        <VerticalPill vertical={order.vertical} />
        <StatusPill status={order.status} />
        <span className="text-xs text-muted">
          Host · {memberName(order.host_id)}
        </span>
        <span className="text-xs text-muted">
          {members.length} member{members.length === 1 ? "" : "s"}
        </span>
        {isOpen ? (
          <span className="inline-flex items-center gap-1 text-xs">
            <span className="text-muted">Closes in</span>
            <Timer
              closesAt={order.closes_at}
              className="text-sm"
              onExpire={lockNow}
            />
          </span>
        ) : null}
      </div>

      {actionError ? (
        <ErrorState
          title="That did not work"
          description={actionError}
          action={
            <Button variant="secondary" onClick={() => setActionError(null)}>
              Dismiss
            </Button>
          }
        />
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-wide text-muted">
            Items subtotal
          </p>
          <p className="mt-1 text-lg font-semibold">
            {formatPaise(split?.subtotalPaise ?? 0)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-wide text-muted">
            Delivery estimate
          </p>
          <p className="mt-1 text-lg font-semibold">
            {formatPaise(order.delivery_fee_paise)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-wide text-muted">
            Group total
          </p>
          <p className="mt-1 text-lg font-semibold">
            {formatPaise(split?.totalPaise ?? order.delivery_fee_paise)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[11px] uppercase tracking-wide text-muted">
            Your share
          </p>
          <p className="mt-1 text-lg font-semibold text-mint">
            {me
              ? formatPaise(shareByUser.get(me.user_id)?.sharePaise ?? 0)
              : "Join to see"}
          </p>
        </Card>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-2 p-4">
        <p className="min-w-0 flex-1 truncate text-xs text-muted">
          <span className="font-semibold text-ink">Pickup:</span>{" "}
          {order.delivery_location}
        </p>
        <span className="shrink-0 rounded-pill bg-surface px-3 py-1 text-xs font-semibold text-ink ring-1 ring-border">
          {confirmedMembers.length} of {members.length} confirmed
        </span>
      </Card>

      {isOpen ? (
        <Card className="bg-primary-soft">
          <p className="text-sm font-semibold text-primary-strong">
            Cart is open
          </p>
          <p className="mt-1 text-sm text-muted">
            Join, add your items, and watch the split update live. When the timer
            hits zero, the server locks the cart and recalculates shares.
          </p>
          {!me ? (
            <Button
              className="mt-3 w-full sm:w-auto"
              disabled={busy === "join"}
              onClick={() => void run("join", () => joinOrderAction(orderId))}
            >
              {busy === "join" ? "Joining…" : "Join this order"}
            </Button>
          ) : isHost ? (
            <Button
              className="mt-3 w-full sm:w-auto"
              disabled={busy === "lock"}
              onClick={() => void run("lock", () => lockOrderAction(orderId))}
            >
              {busy === "lock" ? "Locking…" : "Lock cart & place order"}
            </Button>
          ) : null}
        </Card>
      ) : null}

      {isLocked ? (
        <Card className="bg-mint-soft">
          <p className="text-sm font-semibold text-mint">
            Cart locked · shares are frozen
          </p>
          <p className="mt-1 text-sm text-muted">
            Items and membership can no longer change. Delivery is split equally;
            the rounding remainder goes to the host.
          </p>
        </Card>
      ) : null}

      {isPlaced ? (
        <Card className="bg-mint-soft">
          <p className="text-sm font-semibold text-mint">
            Combined order placed
          </p>
          <p className="mt-2 text-sm text-muted">
            Order reference:{" "}
            <code className="rounded bg-surface-raised px-1.5 py-0.5 text-xs font-semibold text-ink">
              {displayOrderReference(order.swiggy_order_id)}
            </code>
          </p>
          <p className="mt-1 text-xs text-muted">
            One combined checkout for all confirmed group items.
          </p>
          {tracking ? (
            <TrackingStepper tracking={tracking} />
          ) : trackingError ? (
            <p role="alert" className="mt-2 text-xs text-warning">
              {trackingError}
            </p>
          ) : null}
          {placeResult?.estimateNote ? (
            <p className="mt-2 rounded-xl bg-surface-raised p-3 text-xs text-warning">
              {placeResult.estimateNote}
            </p>
          ) : null}
        </Card>
      ) : null}

      {isCancelled ? (
        <Card className="bg-danger/5">
          <p className="text-sm font-semibold text-danger">
            This order was cancelled
          </p>
          <p className="mt-1 text-sm text-muted">
            No payment or Swiggy order was made.
          </p>
        </Card>
      ) : null}

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">Shared cart</h2>
          {isOpen && me ? (
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => setSheetOpen(true)}>
                + Add items
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCartDrawerOpen(true)}
              >
                View cart
              </Button>
            </div>
          ) : null}
        </div>

        {items.length === 0 ? (
          <EmptyState
            title="No items in the cart yet"
            description={
              isOpen
                ? "Join and add the first item from this store's catalog."
                : "The cart locked empty, so it cannot be placed."
            }
          />
        ) : null}

        <div className="space-y-4">
          {sortedMembers.map((member) => {
            const memberItems = itemsByMember.get(member.user_id) ?? [];
            const memberShare = shareByUser.get(member.user_id);
            const isMe = member.user_id === actor.profileId;
            return (
              <div
                key={member.user_id}
                className="rounded-xl border border-border p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Avatar name={memberName(member.user_id)} size="sm" />
                    <span className="text-sm font-semibold">
                      {memberName(member.user_id)}
                    </span>
                    {member.user_id === order.host_id ? (
                      <span className="rounded-pill bg-primary-soft px-2 py-0.5 text-[10px] font-semibold text-primary-strong">
                        Host
                      </span>
                    ) : null}
                    {isMe ? (
                      <span className="rounded-pill bg-surface px-2 py-0.5 text-[10px] font-semibold text-muted">
                        You
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {member.paid_at ? (
                      <span className="rounded-pill bg-mint-soft px-2 py-0.5 font-semibold text-mint">
                        Share confirmed
                      </span>
                    ) : isLocked ? (
                      <span className="rounded-pill bg-warning/10 px-2 py-0.5 font-semibold text-warning">
                        Not confirmed
                      </span>
                    ) : null}
                    <span className="font-semibold">
                      {formatPaise(memberShare?.sharePaise ?? 0)}
                    </span>
                  </div>
                </div>

                {memberItems.length === 0 ? (
                  <p className="mt-2 text-xs text-muted">No items yet.</p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {memberItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate">{item.name}</p>
                          <p className="text-xs text-muted">
                            {item.qty} × {formatPaise(item.unit_price_paise)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          {isOpen && isMe ? (
                            <>
                              <button
                                type="button"
                                aria-label={`Remove one ${item.name}`}
                                disabled={busy === `qty:${item.id}`}
                                onClick={() => void changeQty(item, -1)}
                                className="size-8 rounded-pill border border-border text-sm font-semibold disabled:opacity-50"
                              >
                                −
                              </button>
                              <span className="w-6 text-center text-sm font-semibold">
                                {item.qty}
                              </span>
                              <button
                                type="button"
                                aria-label={`Add one ${item.name}`}
                                disabled={busy === `qty:${item.id}`}
                                onClick={() => void changeQty(item, 1)}
                                className="size-8 rounded-pill border border-border text-sm font-semibold disabled:opacity-50"
                              >
                                +
                              </button>
                            </>
                          ) : (
                            <span className="text-xs text-muted">
                              {item.qty} pcs
                            </span>
                          )}
                          <span className="ml-2 w-20 text-right font-semibold">
                            {formatPaise(item.unit_price_paise * item.qty)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {isLocked && me && !me.paid_at ? (
        <Card className="space-y-2">
          <h2 className="text-lg font-semibold">Your share</h2>
          <p className="text-2xl font-bold">
            {formatPaise(shareByUser.get(me.user_id)?.sharePaise ?? 0)}
          </p>
          <p className="text-xs text-muted">
            Confirm your share so the host can place the combined order.
          </p>
          <Button
            className="w-full sm:w-auto"
            disabled={busy === "pay"}
            onClick={() => void run("pay", () => markPaidAction(orderId))}
          >
            {busy === "pay" ? "Confirming…" : "Confirm my share"}
          </Button>
        </Card>
      ) : null}

      {isLocked && me && me.paid_at ? (
        <Card className="bg-mint-soft">
          <p className="text-sm font-semibold text-mint">
            Your share is confirmed
          </p>
          <p className="mt-1 text-xs text-muted">
            {formatPaise(shareByUser.get(me.user_id)?.sharePaise ?? 0)} ·{" "}
            {formatIst(me.paid_at)}
          </p>
        </Card>
      ) : null}

      {isHost && isLocked ? (
        <Card className="space-y-3">
          {mcpConnection?.mode === "live" && !mcpConnection.connected ? (
            <>
              <h2 className="text-lg font-semibold">Connect Swiggy to place</h2>
              <p className="text-sm text-muted">
                Connect Swiggy to place the combined order. The host confirms it
                before it goes through.
              </p>
              <Link
                href="/api/auth/swiggy/connect"
                className="inline-flex items-center gap-2 rounded-xl border border-primary bg-primary-soft px-4 py-2 text-sm font-semibold text-primary-strong hover:bg-primary/50"
              >
                <span className="size-4 rounded-full bg-primary" /> Connect Swiggy
              </Link>
            </>
          ) : (
            cartReview ? (
              <>
                <h2 className="text-lg font-semibold">Confirmed Swiggy cart</h2>
                <p className="text-sm text-muted">
                  {cartReview.storeName} ·
                  {cartReview.vertical === "instamart" ? "Instamart" : "Food"}
                </p>
                <ul className="space-y-1 text-sm">
                  {cartReview.lines.map((line) => (
                    <li key={line.name}>
                      {line.name} × {line.qty}&nbsp;·&nbsp;
                      {formatPaise(line.lineTotalPaise)}
                    </li>
                  ))}
                </ul>
                <dl className="grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-muted">
                      Item total
                    </dt>
                    <dd className="font-semibold">
                      {formatPaise(cartReview.itemTotalPaise)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-muted">
                      Delivery
                    </dt>
                    <dd className="font-semibold">
                      {formatPaise(cartReview.deliveryFeePaise)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-muted">
                      Total
                    </dt>
                    <dd className="font-semibold">
                      {formatPaise(cartReview.totalPaise)}
                    </dd>
                  </div>
                </dl>
                {cartReview.estimateNote ? (
                  <p className="text-xs text-muted">
                    {cartReview.estimateNote}
                  </p>
                ) : null}
                {unpaid.length > 0 ? (
                  <div className="rounded-xl border border-warning/30 bg-warning/5 p-3">
                    <p className="text-sm font-semibold text-warning">
                      {unpaid
                        .map((member) => memberName(member.user_id))
                        .join(", ")}{" "}
                      still need to mark payment.
                    </p>
                    <label className="mt-2 flex items-start gap-2 text-xs text-muted">
                      <input
                        type="checkbox"
                        checked={allowUnpaid}
                        onChange={(event) => setAllowUnpaid(event.target.checked)}
                        className="mt-0.5"
                      />
                      <span>
                        Visible override: place this order while members are
                        unpaid. The host takes on the collection responsibility.
                      </span>
                    </label>
                  </div>
                ) : (
                  <p className="rounded-xl bg-mint-soft p-3 text-sm font-semibold text-mint">
                    All members confirmed their shares.
                  </p>
                )}
                <Button
                  size="lg"
                  className="w-full sm:w-auto"
                  disabled={!canPlaceNow || busy === "place"}
                  onClick={() => void handleConfirmPlace()}
                >
                  {busy === "place" ? "Placing…" : "Confirm & place order"}
                </Button>
                {!canPlaceNow && unpaid.length > 0 ? (
                  <p className="text-xs text-muted">
                    Tick the visible override or wait for every member to mark
                    payment.
                  </p>
                ) : null}
              </>
            ) : (
              <>
                <h2 className="text-lg font-semibold">Review the combined order</h2>
                <p className="text-sm text-muted">
                  Review the final Swiggy cart before the host places it.
                </p>
                {unpaid.length > 0 ? (
                  <div className="rounded-xl border border-warning/30 bg-warning/5 p-3">
                    <p className="text-sm font-semibold text-warning">
                      {unpaid
                        .map((member) => memberName(member.user_id))
                        .join(", ")}{" "}
                      still need to mark payment.
                    </p>
                    <label className="mt-2 flex items-start gap-2 text-xs text-muted">
                      <input
                        type="checkbox"
                        checked={allowUnpaid}
                        onChange={(event) => setAllowUnpaid(event.target.checked)}
                        className="mt-0.5"
                      />
                      <span>
                        Visible override: place this order while members are
                        unpaid. The host takes on the collection responsibility.
                      </span>
                    </label>
                  </div>
                ) : (
                  <p className="rounded-xl bg-mint-soft p-3 text-sm font-semibold text-mint">
                    All members confirmed their shares.
                  </p>
                )}
                <Button
                  size="lg"
                  className="w-full sm:w-auto"
                  disabled={!canReviewNow || busy === "review" || busy === "place"}
                  onClick={() => void handleReview()}
                >
                  {busy === "review" ? "Reviewing…" : "Review Swiggy cart"}
                </Button>
                {reviewError ? (
                  <p role="alert" className="text-xs text-warning">
                    {reviewError}
                  </p>
                ) : null}
              </>
            ))}
          </Card>
        ) : null}

      {!isPlaced && !isCancelled ? (
        <div className="flex flex-wrap gap-2">
          {isHost ? (
            <Button
              variant="danger"
              disabled={busy === "cancel"}
              onClick={() => void handleCancel()}
            >
              {busy === "cancel" ? "Cancelling…" : "Cancel order"}
            </Button>
          ) : null}
          {me && !isHost && isOpen ? (
            <Button
              variant="secondary"
              disabled={busy === "leave"}
              onClick={() => void handleLeave()}
            >
              {busy === "leave" ? "Leaving…" : "Leave order"}
            </Button>
          ) : null}
          <Link href="/group-orders" className={buttonStyles("ghost", "md")}>
            Back to campus orders
          </Link>
        </div>
      ) : null}

      <CatalogSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        vertical={order.vertical as Vertical}
        storeId={order.store_id}
        storeName={order.store_name}
        busyItemId={busyItemId}
        items={items}
        onAdd={(catalogItemId) => void addItem(catalogItemId)}
        onQtyChange={(catalogItemId, delta) => {
          setSheetOpen(false);
          void changeQtyItem(catalogItemId, delta);
        }}
      />
      <CartDrawer
        open={cartDrawerOpen}
        onClose={() => setCartDrawerOpen(false)}
        storeName={order.store_name}
        deliveryFeePaise={order.delivery_fee_paise}
        items={items}
        onQtyChange={(catalogItemId, delta) => {
          setCartDrawerOpen(false);
          void changeQtyItem(catalogItemId, delta);
        }}
        onCheckout={() => {
          setCartDrawerOpen(false);
        }}
      />
    </div>
  );
}
