"use client";

import { Button } from "@/shared/ui/primitives/button";
import { cn } from "@/shared/lib/cn";
import type { Deal } from "@/features/feature-1/lib/types";

interface DealCardProps {
  deal: Deal;
  onAdd: (deal: Deal) => void;
}

export function DealCard({ deal, onAdd }: DealCardProps) {
  const price = (deal.pricePaise / 100).toFixed(0);
  const rating = (deal.rating ?? 4).toFixed(1);

  return (
    <div
      className={cn(
        "flex flex-col rounded-[16px] border border-border bg-white shadow-sm overflow-hidden transition-transform hover:scale-[1.01]",
      )}
    >
      <div className="relative aspect-video bg-[#f2f2f2]">
        {deal.imageUrl ? (
          <img
            src={deal.imageUrl}
            alt={deal.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center text-[10px] text-muted">
            No image
          </div>
        )}
        <div className="absolute top-2 right-2 flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-semibold">
          <span aria-hidden="true">★</span>
          <span>{rating}</span>
        </div>
        <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#fc8019] text-[10px] font-bold text-white">
          ₹{price}
        </div>
      </div>

      <div className="p-3">
        <p className="text-[10px] font-semibold text-primary-strong uppercase tracking-wide mb-0.5">
          {deal.restaurant}
        </p>
        <h3 className="text-sm font-bold text-ink leading-snug mb-1.5">
          {deal.name}
        </h3>
        <div className="flex items-center gap-2 text-[11px] text-muted mb-2">
          {deal.cuisines.length > 0 ? (
            <span>{deal.cuisines.join(" · ")}</span>
          ) : null}
          <span>·</span>
          <span>{deal.etaMinutes} min</span>
        </div>
        <Button
          variant="primary"
          size="sm"
          className="w-full"
          onClick={() => onAdd(deal)}
        >
          Add to order
        </Button>
        <p className="mt-1.5 text-[10px] text-muted">{deal.reason}</p>
      </div>
    </div>
  );
}
