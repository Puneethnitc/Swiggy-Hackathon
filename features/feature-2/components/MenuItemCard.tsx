"use client";

import Image from "next/image";
import { formatPaise } from "@/shared/lib/money";
import { Button } from "@/shared/ui/primitives/button";
import type { CatalogItem } from "@/features/feature-2/lib/types";

interface MenuItemCardProps {
  item: CatalogItem;
  busy: boolean;
  onAdd: (catalogItemId: string) => void;
  addedQty?: number;
  onQtyChange?: (catalogItemId: string, delta: number) => void;
}

export function MenuItemCard({
  item,
  busy,
  onAdd,
  addedQty = 0,
  onQtyChange,
}: MenuItemCardProps) {
  const isVeg = item.isVeg;
  const isBestseller = item.isBestseller;

  return (
    <div className="flex items-start gap-3 rounded-xl border border-border p-3 bg-surface-raised">
      {/* Image */}
      <div className="relative flex-shrink-0 w-20 h-20 rounded-xl bg-surface overflow-hidden">
        {item.imageUrl ? (
          <Image
            src={item.imageUrl}
            alt=""
            fill
            className="object-cover"
            sizes="(max-width: 640px) 100vw, 20vw"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted text-[10px]">
            No image
          </div>
        )}
        {isBestseller && (
          <span className="absolute top-1 right-1 rounded-md bg-primary px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
            Bestseller
          </span>
        )}
      </div>

      {/* Details */}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-1">
          <p className="truncate text-sm font-semibold text-ink">
            {item.name}
          </p>
          {isVeg ? (
            <span className="flex items-center gap-1 rounded-md bg-mint/10 px-2 py-0.5 text-[10px] font-semibold text-mint">
              <span className="relative inline-block w-1 h-1 rounded-full bg-mint" />
              Veg
            </span>
          ) : null}
        </div>
        {item.description ? (
          <p className="mt-0.5 truncate text-[11px] text-muted">
            {item.description}
          </p>
        ) : null}
        {item.category ? (
          <p className="mt-0.5 text-[10px] text-muted">
            {item.category}
          </p>
        ) : null}
      </div>

      {/* Price + action */}
      <div className="flex items-end gap-2">
        <div>
          <p className="text-sm font-semibold text-ink">
            {formatPaise(item.unitPricePaise)}
          </p>
        </div>
        {addedQty > 0 && onQtyChange ? (
          <div className="flex items-center gap-1.5 rounded-xl border border-border bg-surface px-2 py-0.5">
            <Button
              variant="secondary"
              size="sm"
              className="min-h-6 p-1"
              onClick={() => onQtyChange(item.catalogItemId, -1)}
              disabled={addedQty <= 1 || busy}
            >
              –
            </Button>
            <span className="text-xs font-semibold">{addedQty}</span>
            <Button
              variant="secondary"
              size="sm"
              className="min-h-6 p-1"
              onClick={() => onQtyChange(item.catalogItemId, 1)}
              disabled={busy}
            >
              +
            </Button>
          </div>
        ) : (
          <Button
            size="sm"
            disabled={busy}
            onClick={() => onAdd(item.catalogItemId)}
          >
            {busy ? "Adding…" : "Add"}
          </Button>
        )}
      </div>
    </div>
  );
}
