"use client";

import Image from "next/image";
import { useCallback } from "react";
import { formatPaise } from "@/shared/lib/money";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { Sheet } from "@/shared/ui/primitives/sheet";
import type { ItemRow } from "@/features/feature-2/lib/types";

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  storeName: string;
  deliveryFeePaise: number;
  items: ItemRow[];
  onQtyChange: (catalogItemId: string, delta: number) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  onClose,
  storeName,
  deliveryFeePaise,
  items,
  onQtyChange,
  onCheckout,
}: CartDrawerProps) {
  const itemTotal = items.reduce(
    (sum, item) => sum + item.unit_price_paise * item.qty,
    0,
  );
  const totalQty = items.reduce((sum, item) => sum + item.qty, 0);
  const grandTotal = itemTotal + deliveryFeePaise;

  const handleQtyChange = useCallback(
    (catalogItemId: string, delta: number) => {
      onQtyChange(catalogItemId, delta);
    },
    [onQtyChange],
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Cart · ${storeName}`}
      description={`${totalQty} item${totalQty === 1 ? "" : "s"} · one shared cart`}
      footer={
        <div className="space-y-2 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-semibold text-ink">Grand total</span>
            <span className="text-lg font-bold text-ink">
              {formatPaise(grandTotal)}
            </span>
          </div>
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            onClick={onCheckout}
            disabled={items.length === 0}
          >
            {items.length === 0 ? "Your cart is empty" : "Review & place order"}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        <Card className="p-3">
          <div className="flex items-baseline justify-between gap-2 mb-1">
            <span className="text-[11px] uppercase tracking-wide text-muted">
              Items subtotal
            </span>
            <span className="text-sm font-semibold text-ink">
              {formatPaise(itemTotal)}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] uppercase tracking-wide text-muted">
              Delivery fee
            </span>
            <span className="text-sm font-semibold text-ink">
              {formatPaise(deliveryFeePaise)}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-1 mt-1 pt-2 border-t border-border">
            <span className="text-xs font-medium text-ink">Payable</span>
            <span className="text-sm font-bold text-ink">
              {formatPaise(grandTotal)}
            </span>
          </div>
        </Card>

        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted">
            Your cart is empty. Add items from the store catalog.
          </div>
        ) : (
          <div className="space-y-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3 rounded-xl border border-border p-3 bg-surface-raised"
              >
                <div className="relative flex-shrink-0 w-14 h-14 rounded-lg bg-surface overflow-hidden">
                  {item.image_url ? (
                    <Image
                      src={item.image_url}
                      alt=""
                      fill
                      className="object-cover"
                      sizes="(max-width: 640px) 100vw, 14vw"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted text-[10px]">
                      No image
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {item.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {formatPaise(item.unit_price_paise)} each
                  </p>
                </div>
                <div className="flex items-end gap-2">
                  <div className="flex items-center gap-1.5 rounded-xl border border-border bg-surface px-2 py-0.5">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="min-h-6 p-1"
                      onClick={() => handleQtyChange(item.catalog_item_id, -1)}
                      disabled={item.qty <= 1}
                    >
                      –
                    </Button>
                    <span className="text-xs font-semibold">{item.qty}</span>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="min-h-6 p-1"
                      onClick={() =>
                        handleQtyChange(item.catalog_item_id, 1)
                      }
                    >
                      +
                    </Button>
                  </div>
                  <span className="text-sm font-semibold text-ink">
                    {formatPaise(item.unit_price_paise * item.qty)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </Sheet>
  );
}
