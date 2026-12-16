"use client";

import Image from "next/image";
import { formatPaise } from "@/shared/lib/money";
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
  const ratingText =
    store.avgRating !== undefined ? store.avgRating.toFixed(1) : "—";
  const costText =
    store.costForTwoPaise !== undefined
      ? formatPaise(store.costForTwoPaise)
      : "—";

  return (
    <article
      onClick={onSelect}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
      className={`
        group block cursor-pointer transition-all duration-150
        rounded-xl border p-1
        ${selected
          ? "border-orange-500 bg-orange-50/50"
          : "border-border hover:border-border hover:shadow-sm"}
      `}
    >
      <div className="relative h-32 w-full overflow-hidden rounded-lg bg-surface-raised">
        {store.imageUrl ? (
          <Image
            src={store.imageUrl}
            alt=""
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-200"
            sizes="(max-width: 640px) 100vw, 33vw"
            priority
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-surface-raised">
            <span className="text-[10px] text-muted">No image</span>
          </div>
        )}
        {/* Offer badge - Swiggy green */}
        {store.offer && (
          <span className="absolute top-2 left-2 z-20 inline-flex items-center gap-1 rounded-md bg-mint px-2 py-0.5 text-[9px] font-bold text-white shadow-sm">
            <span className="w-1 h-1 rounded-full bg-white" />
            {store.offer}
          </span>
        )}
        {/* ETA badge */}
        {store.etaMinutes !== undefined && (
          <span className="absolute bottom-2 left-2 z-20 inline-flex items-center gap-1 rounded-md bg-black/[60] px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
            <span className="w-1 h-1 rounded-full bg-white" />
            {store.etaMinutes} min
          </span>
        )}
        {/* Store name overlay */}
        <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black/80 to-transparent z-10">
          <span className="text-sm font-bold text-white shadow-sm truncate">
            {store.name}
          </span>
        </div>
      </div>

      <div className="mt-2 flex flex-col gap-1">
        <div className="flex items-baseline gap-1">
          <span className="text-[10px] font-bold text-muted">
            {ratingText}
          </span>
          <span className="text-[10px] text-muted">
            · {costText} for two
          </span>
        </div>
        {cuisines ? (
          <p className="mt-0.5 text-[10px] text-muted truncate">
            {cuisines}
          </p>
        ) : null}
        {store.areaName && store.distanceKm !== undefined ? (
          <p className="mt-0.5 text-[10px] text-muted truncate">
            {store.areaName} · {store.distanceKm.toFixed(1)} km
          </p>
        ) : null}
      </div>
    </article>
  );
}
