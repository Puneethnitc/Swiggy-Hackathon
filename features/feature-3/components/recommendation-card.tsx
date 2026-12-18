"use client";

import { useId, useState } from "react";
import { formatPaise } from "@/shared/lib/money";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { formatIstTime, nextMealSlot } from "@/features/feature-3/lib/dates";
import type {
  MealSlot,
  RecommendationCard as CardData,
} from "@/features/feature-3/lib/types";
import { LiveDataBadge } from "@/features/feature-3/components/live-data-badge";
import { addRecommendedMealToDiary } from "@/features/feature-3/server/actions";

function priceLabel(card: CardData): string | null {
  if (card.pricePaise === undefined) return null;
  const price = formatPaise(card.pricePaise);
  if (card.priceBasis === "item_price") return `${price} item price`;
  if (card.priceBasis === "variant_price") {
    return `${price} variant price${card.variantLabel ? ` · ${card.variantLabel}` : ""}`;
  }
  return price;
}

export function RecommendationCardView({
  card,
  onDiaryUpdated,
}: {
  card: CardData;
  onDiaryUpdated?: () => Promise<void> | void;
}) {
  const price = priceLabel(card);
  const [mealSlot, setMealSlot] = useState<MealSlot>(() => nextMealSlot());
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const slotSelectId = useId();

  async function handleAddToDiary() {
    if (adding || added) return;
    const confirmed = window.confirm(
      `Add "${card.name}" to your diary as a ${mealSlot} meal? Nutrition values are estimates, and logged spend uses only the item price shown (not final payable).`,
    );
    if (!confirmed) return;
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
  const verticalLabel =
    card.vertical === "food"
      ? "Food"
      : card.vertical === "instamart"
        ? "Instamart"
        : "Dineout";

  return (
    <Card className="min-w-0 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <LiveDataBadge tone="mint">{verticalLabel} · live</LiveDataBadge>
            {card.isVeg === true ? (
              <span className="rounded-pill bg-mint-soft px-2 py-0.5 text-[10px] font-semibold text-mint">
                Veg
              </span>
            ) : null}
            {card.inStock === true ? (
              <span className="rounded-pill bg-primary-soft px-2 py-0.5 text-[10px] font-semibold text-primary-strong">
                In stock
              </span>
            ) : null}
          </div>
          <h3 className="mt-2 break-words text-base font-semibold leading-snug">
            {card.name}
          </h3>
          {card.restaurantName ? (
            <p className="mt-0.5 break-words text-xs text-muted">
              {card.restaurantName}
            </p>
          ) : null}
          {card.areaName || (card.cuisines && card.cuisines.length > 0) ? (
            <p className="mt-0.5 break-words text-xs text-muted">
              {[card.areaName, card.cuisines?.slice(0, 3).join(", ")]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ) : null}
        </div>
        {price ? (
          <div className="shrink-0 text-right">
            <p className="text-sm font-semibold">{price.split(" ").slice(0, 1)}</p>
            <p className="text-[10px] text-muted">
              {card.priceBasis === "item_price"
                ? "item price only"
                : "variant price only"}
            </p>
          </div>
        ) : (
          <span className="text-[11px] text-muted">Price not returned</span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
        {card.rating ? <span>★ {card.rating}</span> : null}
        {card.etaMinutes ? <span>{card.etaMinutes} min ETA</span> : null}
        {card.distanceKm !== undefined && card.distanceKm > 0 ? (
          <span>{card.distanceKm} km</span>
        ) : null}
        <span>Fetched {formatIstTime(card.fetchedAt)} IST</span>
      </div>

      {card.why.length > 0 ? (
        <ul className="mt-3 space-y-1 text-xs leading-relaxed text-ink">
          {card.why.map((reason, index) => (
            <li key={index} className="flex gap-1.5">
              <span aria-hidden className="text-primary">
                •
              </span>
              <span className="min-w-0 break-words">{reason}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-3 rounded-xl bg-surface p-2.5 text-xs">
        <p className="font-semibold text-ink">Nutrition estimate</p>
        {card.nutritionEstimate.source === "unavailable" ? (
          <p className="mt-1 leading-relaxed text-muted">
            {card.nutritionEstimate.note}
          </p>
        ) : (
          <>
            <p className="mt-1 font-medium">
              {card.nutritionEstimate.calories ?? "—"} kcal ·{" "}
              {card.nutritionEstimate.proteinG ?? "—"} g protein ·{" "}
              {card.nutritionEstimate.carbsG ?? "—"} g carbs ·{" "}
              {card.nutritionEstimate.fatG ?? "—"} g fat
            </p>
            <p className="mt-1 leading-relaxed text-muted">
              {card.nutritionEstimate.note}
            </p>
          </>
        )}
      </div>

      <p className="mt-2 break-words rounded-xl border border-warning/25 bg-warning/10 p-2.5 text-[11px] leading-relaxed text-ink">
        ⚠ {card.allergenWarning}
      </p>

      {card.vertical === "food" ? (
        <div className="mt-3 rounded-xl border border-border bg-surface p-2.5">
          <div className="flex flex-wrap items-end gap-2">
            <label htmlFor={slotSelectId} className="text-xs">
              <span className="mb-1 block font-medium">Add to diary as</span>
              <select
                id={slotSelectId}
                value={mealSlot}
                onChange={(event) =>
                  setMealSlot(event.target.value as MealSlot)
                }
                disabled={adding || added}
                className="min-h-9 rounded-lg border border-border bg-surface-raised px-2 text-xs outline-none focus:border-primary"
              >
                {(["breakfast", "lunch", "dinner", "snack", "other"] as MealSlot[]).map(
                  (slot) => (
                    <option key={slot} value={slot}>
                      {slot[0].toUpperCase() + slot.slice(1)}
                    </option>
                  ),
                )}
              </select>
            </label>
            {card.nutritionEstimate.source !== "unavailable" ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void handleAddToDiary()}
                disabled={adding || added}
              >
                {adding ? "Adding…" : added ? "Added to diary" : "Add to diary"}
              </Button>
            ) : (
              <span className="text-[11px] leading-relaxed text-muted">
                No nutrition estimate for this item; use Log Meal to add it
                manually.
              </span>
            )}
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-muted">
            Nothing is added until you confirm. Logged spend uses the item price
            shown only, not final payable.
          </p>
          {addError ? (
            <p role="alert" className="mt-2 text-xs font-medium text-danger">
              {addError}
            </p>
          ) : null}
          {added ? (
            <p role="status" className="mt-2 text-xs font-medium text-mint">
              Added as a {mealSlot} meal. Open Today to see updated totals.
            </p>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}
