"use client";

import Link from "next/link";
import { formatPaise } from "@/shared/lib/money";

interface SwiggyRestaurantCardProps {
  id: string;
  name: string;
  imageUrl?: string | null;
  cuisines?: string[];
  avgRating?: number;
  costForTwoPaise?: number;
  offer?: string | null;
  areaName?: string | null;
  distanceKm?: number;
  etaMinutes?: number;
  onSelect: (id: string) => void;
}

export function SwiggyRestaurantCard({
  id,
  name,
  imageUrl,
  cuisines,
  avgRating,
  costForTwoPaise,
  offer,
  areaName,
  distanceKm,
  etaMinutes,
  onSelect,
}: SwiggyRestaurantCardProps) {
  const cuisinesText = cuisines?.slice(0, 2).join(" · ") || "";
  const ratingText =
    avgRating !== undefined ? avgRating.toFixed(1) : "—";
  const costText =
    costForTwoPaise !== undefined ? formatPaise(costForTwoPaise) : "—";

  return (
    <Link
      href="#"
      onClick={(e) => {
        e.preventDefault();
        onSelect(id);
      }}
      className="group block"
    >
      <div className="relative aspect-video rounded-xl bg-surface overflow-hidden hairline">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted text-[10px]">
            No image
          </div>
        )}
        {offer && (
          <span className="absolute top-2 left-2 z-10 rounded-md bg-mint px-2 py-0.5 text-[9px] font-bold text-white shadow-sm">
            {offer}
          </span>
        )}
        <div className="absolute bottom-0 left-0 right-0 z-10 p-2 bg-gradient-to-t from-black/70 to-transparent">
          <div className="flex items-baseline justify-between text-white">
            <span className="text-sm font-bold">{name}</span>
            <span className="text-xs font-bold">
              {etaMinutes ? `${etaMinutes} min` : "—"}
            </span>
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-baseline gap-1">
        <span className="text-[10px] font-bold text-muted">
          {ratingText}
        </span>
        <span className="text-[10px] text-muted">
          · {costText} for two
        </span>
      </div>
      {cuisinesText ? (
        <p className="mt-0.5 text-[10px] text-muted">
          {cuisinesText}
        </p>
      ) : null}
      {areaName && distanceKm !== undefined ? (
        <p className="mt-0.5 text-[10px] text-muted">
          {areaName} · {distanceKm.toFixed(1)} km
        </p>
      ) : null}
    </Link>
  );
}
