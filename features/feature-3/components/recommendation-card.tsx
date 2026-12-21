"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/shared/lib/cn";
import { addToNutriCart } from "@/features/feature-3/components/nutri-cart";
import { formatPaise } from "@/shared/lib/money";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { nextMealSlot } from "@/features/feature-3/lib/dates";
import type {
  CartAddResult,
  MealSlot,
  RecommendationCard as CardData,
} from "@/features/feature-3/lib/types";
import {
  addRecommendedItemToCart,
  addRecommendedMealToDiary,
} from "@/features/feature-3/server/actions";

const MEAL_SLOTS: MealSlot[] = [
  "breakfast",
  "lunch",
  "dinner",
  "snack",
  "other",
];

function MealSlotPicker({
  value,
  onChange,
  disabled,
}: {
  value: MealSlot;
  onChange: (slot: MealSlot) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const label = value[0].toUpperCase() + value.slice(1);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Choose meal slot"
        onClick={() => setOpen((current) => !current)}
        className={cn(
          "inline-flex h-9 min-w-[108px] items-center justify-between gap-2 rounded-pill border bg-surface-raised px-3.5 text-xs font-semibold text-ink transition-colors disabled:opacity-50",
          open
            ? "border-primary ring-2 ring-primary/15"
            : "border-border hover:border-primary/40",
        )}
      >
        <span>{label}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn(
            "size-3.5 text-muted transition-transform duration-150",
            open && "rotate-180 text-primary",
          )}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <ul
          role="listbox"
          aria-label="Meal slots"
          className="absolute bottom-full left-0 z-40 mb-1.5 w-36 overflow-hidden rounded-2xl border border-border bg-surface-raised p-1 shadow-[0_10px_28px_rgb(28_28_28_/_0.12)]"
        >
          {MEAL_SLOTS.map((slot) => {
            const selected = slot === value;
            return (
              <li key={slot} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(slot);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors",
                    selected
                      ? "bg-primary-soft text-primary-strong"
                      : "text-ink hover:bg-surface",
                  )}
                >
                  <span>{slot[0].toUpperCase() + slot.slice(1)}</span>
                  {selected ? (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="size-3.5 text-primary"
                    >
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export function RecommendationCardView({
  card,
  onDiaryUpdated,
}: {
  card: CardData;
  onDiaryUpdated?: () => Promise<void> | void;
}) {
  const [mealSlot, setMealSlot] = useState<MealSlot>(() => nextMealSlot());
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [cartAdding, setCartAdding] = useState(false);
  const [cartResult, setCartResult] = useState<CartAddResult | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);
  const verticalLabel =
    card.vertical === "food"
      ? "Food"
      : card.vertical === "instamart"
        ? "Instamart"
        : "Dineout";
  const cartAvailable =
    card.cart !== undefined &&
    (card.vertical === "food"
      ? Boolean(card.cart.restaurantId && card.cart.menuItemId)
      : card.vertical === "instamart"
        ? Boolean(card.cart.spinId && card.cart.skuId)
        : false);

  async function handleAddToDiary() {
    if (adding || added) return;
    setAddError(null);
    setAdding(true);
    try {
      const result = await addRecommendedMealToDiary({
        externalId: card.id,
        mealSlot,
      });
      if (!result.ok) {
        setAddError(result.error);
        return;
      }
      setAdded(true);
      await onDiaryUpdated?.();
    } finally {
      setAdding(false);
    }
  }

  async function handleAddToCart() {
    if (cartAdding || cartResult) return;
    if (card.vertical !== "food" && card.vertical !== "instamart") return;
    setCartError(null);
    addToNutriCart({
      id: `${card.vertical}:${card.id}`,
      name: card.name,
      restaurantName:
        card.restaurantName ||
        (card.vertical === "instamart" ? "Instamart" : "Swiggy Food"),
      priceRupees:
        card.pricePaise !== null && card.pricePaise !== undefined
          ? Math.round(card.pricePaise / 100)
          : 0,
      calories: card.nutritionEstimate?.calories ?? null,
      proteinG: card.nutritionEstimate?.proteinG ?? null,
    });
    setCartResult({
      message: "Added to My Nutri Cart",
      vertical: card.vertical,
      externalId: card.id,
      confirmed: true,
      quantity: 1,
      itemName: card.name,
      cartItemCount: 1,
    } as never);
  }

  const canLogToDiary =
    card.vertical === "food" &&
    card.nutritionEstimate.source !== "unavailable";

  return (
    <Card className="flex h-full min-w-0 flex-col justify-between gap-3 p-3.5 transition-colors hover:border-primary/35">
      <div className="space-y-2.5">
        {/* Top row: dish photo + details + price */}
        <div className="flex items-start gap-3">
          {card.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={card.imageUrl}
              alt={card.name}
              loading="lazy"
              className="size-16 shrink-0 rounded-xl bg-surface object-cover ring-1 ring-border"
            />
          ) : (
            <div
              aria-hidden="true"
              className="grid size-16 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary ring-1 ring-border"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="size-6"
              >
                <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
                <path d="M7 2v20" />
                <path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
              </svg>
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  {card.isVeg === true ? (
                    <span
                      title="Vegetarian"
                      className="inline-flex size-3.5 shrink-0 items-center justify-center rounded border border-mint p-[2px]"
                    >
                      <span className="size-1.5 rounded-full bg-mint" />
                    </span>
                  ) : null}
                  <h3 className="truncate text-sm font-bold text-ink">
                    {card.name}
                  </h3>
                </div>

                {card.restaurantName ? (
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {card.restaurantName}
                  </p>
                ) : null}

                {card.areaName || (card.cuisines && card.cuisines.length > 0) ? (
                  <p className="mt-0.5 truncate text-[11px] text-muted">
                    {[card.areaName, card.cuisines?.slice(0, 2).join(", ")]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                ) : null}
              </div>

              {card.pricePaise !== undefined ? (
                <p className="shrink-0 text-sm font-extrabold text-ink">
                  {formatPaise(card.pricePaise)}
                </p>
              ) : null}
            </div>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted">
              {card.rating ? (
                <span className="inline-flex items-center gap-1 font-semibold text-ink">
                  <span className="inline-flex size-3 items-center justify-center rounded-full bg-mint text-[8px] text-white">
                    ★
                  </span>
                  {card.rating}
                </span>
              ) : null}
              {card.etaMinutes ? <span>{card.etaMinutes} min</span> : null}
              {card.distanceKm !== undefined && card.distanceKm > 0 ? (
                <span>{card.distanceKm} km</span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Compact macro pill strip */}
        {card.nutritionEstimate.source !== "unavailable" ? (
          <div className="flex flex-wrap items-center gap-1 text-[10px] font-semibold">
            <span className="rounded-pill bg-surface px-2 py-0.5 text-ink ring-1 ring-border">
              ~{card.nutritionEstimate.calories ?? "—"} kcal
            </span>
            <span className="rounded-pill bg-mint-soft px-2 py-0.5 text-mint">
              {card.nutritionEstimate.proteinG ?? "—"}g P
            </span>
            <span className="rounded-pill bg-primary-soft px-2 py-0.5 text-primary-strong">
              {card.nutritionEstimate.carbsG ?? "—"}g C
            </span>
            <span className="rounded-pill bg-warning/10 px-2 py-0.5 text-warning">
              {card.nutritionEstimate.fatG ?? "—"}g F
            </span>
          </div>
        ) : null}
      </div>

      <div className="space-y-2">

      {/* Unified action bar */}
      {canLogToDiary || cartAvailable ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          {canLogToDiary ? (
            <div className="flex flex-wrap items-center gap-2">
              <MealSlotPicker
                value={mealSlot}
                onChange={setMealSlot}
                disabled={adding || added}
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleAddToDiary()}
                disabled={adding || added}
              >
                {adding ? "Saving…" : added ? "Logged" : "Log meal"}
              </Button>
            </div>
          ) : (
            <span />
          )}

          {cartAvailable ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => void handleAddToCart()}
              disabled={cartAdding || cartResult !== null}
            >
              {cartAdding
                ? "Adding…"
                : cartResult
                  ? "In Swiggy cart"
                  : "Add to cart"}
            </Button>
          ) : null}
        </div>
      ) : null}

      {addError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-xs leading-relaxed text-ink"
        >
          <span aria-hidden="true" className="mt-0.5 shrink-0 text-warning">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </span>
          <span className="min-w-0 flex-1">{addError}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setAddError(null)}
            className="shrink-0 text-muted hover:text-ink"
          >
            ×
          </button>
        </div>
      ) : null}
      {added ? (
        <p role="status" className="rounded-xl bg-mint-soft px-3 py-2 text-xs font-medium text-mint">
          Logged to your {mealSlot} diary.
        </p>
      ) : null}
      {cartError ? (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-xs leading-relaxed text-ink"
        >
          <span aria-hidden="true" className="mt-0.5 shrink-0 text-warning">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          </span>
          <span className="min-w-0 flex-1">{cartError}</span>
          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setCartError(null)}
            className="shrink-0 text-muted hover:text-ink"
          >
            ×
          </button>
        </div>
      ) : null}
      {cartResult ? (
        <p
          role="status"
          className="rounded-xl bg-mint-soft px-3 py-2 text-xs font-medium text-mint"
        >
          Added to your Swiggy cart ({cartResult.totalItems} item
          {cartResult.totalItems === 1 ? "" : "s"}, total{" "}
          {formatPaise(cartResult.totalPaise)}).
        </p>
      ) : null}
      </div>
    </Card>
  );
}
