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

  const isInstamart = store.vertical === "instamart";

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
        group block cursor-pointer transition-transform duration-150
        rounded-2xl
        ${selected
          ? isInstamart
            ? "ring-2 ring-mint ring-offset-2"
            : "ring-2 ring-orange-500 ring-offset-2"
          : "hover:scale-[0.98]"}
      `}
    >
      <div className="relative h-40 w-full overflow-hidden rounded-2xl bg-surface-raised">
        {isInstamart ? (
          <div className="flex size-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-mint-soft via-emerald-50 to-white text-mint">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-12"
            >
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
              <path d="M3 6h18" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
            <span className="text-xs font-extrabold uppercase tracking-wider text-mint">
              Instamart
            </span>
          </div>
        ) : store.imageUrl ? (
          <Image
            src={store.imageUrl}
            alt={store.name}
            fill
            className="object-cover group-hover:scale-105 transition-transform duration-200"
            sizes="(max-width: 640px) 100vw, 25vw"
            priority
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-surface-raised">
            <span className="text-xs text-muted">No image</span>
          </div>
        )}
        {store.offer ? (
          <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/80 via-black/25 to-transparent flex items-end px-3 pb-2">
            <span className="text-sm font-extrabold uppercase tracking-tight text-white drop-shadow-sm truncate">
              {store.offer}
            </span>
          </div>
        ) : null}
      </div>

      <div className="mt-2.5 px-0.5 flex flex-col gap-0.5">
        <h3 className="text-[15px] font-bold text-ink truncate leading-snug">
          {store.name}
        </h3>
        <div className="flex items-center gap-1.5 text-sm font-semibold text-ink">
          <span className="inline-flex size-4 items-center justify-center rounded-full bg-emerald-600 text-[10px] text-white">
            ★
          </span>
          <span>{ratingText}</span>
          {store.etaMinutes !== undefined && (
            <>
              <span className="text-muted">·</span>
              <span>{store.etaMinutes} mins</span>
            </>
          )}
        </div>
        {cuisines ? (
          <p className="text-xs text-muted truncate">{cuisines}</p>
        ) : null}
        {store.areaName ? (
          <p className="text-xs text-muted truncate">{store.areaName}</p>
        ) : null}
      </div>
    </article>
  );
}
