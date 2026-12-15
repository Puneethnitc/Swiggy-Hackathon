"use client";

import Image from "next/image";
import { formatPaise } from "@/shared/lib/money";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import type { StoreOption } from "@/features/feature-2/lib/types";

interface RestaurantCardProps {
  store: StoreOption;
  selected: boolean;
  onSelect: () => void;
}

export function RestaurantCard({
  store,
  selected,
  onSelect,
}: RestaurantCardProps) {
  const cuisines = store.cuisines?.slice(0, 2).join(" · ") || "";
  const ratingLine =
    store.avgRating !== undefined
      ? `${store.avgRating.toFixed(1)} · ${store.costForTwoPaise
          ? formatPaise(store.costForTwoPaise)
          : "—"} for two`
      : "";
  const deliveryLine =
    store.etaMinutes !== undefined || store.distanceKm !== undefined
      ? `${store.etaMinutes ? `${store.etaMinutes} min` : ""}${
          store.distanceKm !== undefined ? ` · ${store.distanceKm.toFixed(1)} km` : ""
        }`
      : "";

  return (
    <Card
      className={cnStoreCard(selected)}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
    >
      <div className="flex flex-col gap-2">
        {/* Image + offer badge */}
        <div className="relative aspect-video rounded-xl bg-surface overflow-hidden">
          {store.imageUrl ? (
            <Image
              src={store.imageUrl}
              alt=""
              fill
              className="object-cover"
              sizes="(max-width: 640px) 100vw, 33vw"
              priority
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-muted text-sm">
              No image
            </div>
          )}
          {store.offer && (
            <span className="absolute top-2 left-2 rounded-md bg-primary px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
              {store.offer}
            </span>
          )}
        </div>

        {/* Name + rating line */}
        <div className="flex items-baseline gap-1">
          <span className="text-sm font-semibold text-ink truncate">
            {store.name}
          </span>
          {ratingLine ? (
            <span className="text-[11px] text-muted">{ratingLine}</span>
          ) : null}
        </div>

        {/* Cuisines + delivery */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-muted">
          {cuisines ? <span>{cuisines}</span> : null}
          {deliveryLine ? (
            <>
              <span className="mx-0.5">·</span>
              <span>{deliveryLine}</span>
            </>
          ) : null}
        </div>

        {/* Select button */}
        <Button
          variant="secondary"
          size="sm"
          className="w-full"
          disabled={selected}
          onClick={onSelect}
        >
          {selected ? "Selected" : "Add to order"}
        </Button>
      </div>
    </Card>
  );
}

function cnStoreCard(selected: boolean): string {
  return (
    "cursor-pointer transition-all duration-150 hover:shadow-md " +
    (selected
      ? "border-primary bg-primary/5"
      : "border-border hover:border-primary/40")
  );
}
