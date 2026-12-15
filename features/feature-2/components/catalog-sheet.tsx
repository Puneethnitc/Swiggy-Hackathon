"use client";

import { useEffect, useState } from "react";
import { Button } from "@/shared/ui/primitives/button";
import { Skeleton } from "@/shared/ui/primitives/skeleton";
import { Sheet } from "@/shared/ui/primitives/sheet";
import { MenuItemCard } from "@/features/feature-2/components/MenuItemCard";
import type {
  ItemRow,
  StoreCatalog,
  Vertical,
} from "@/features/feature-2/lib/types";
import { getCatalogAction } from "@/features/feature-2/server/actions";

export function CatalogSheet({
  open,
  onClose,
  vertical,
  storeId,
  storeName,
  busyItemId,
  items,
  onAdd,
  onQtyChange,
}: {
  open: boolean;
  onClose: () => void;
  vertical: Vertical;
  storeId: string;
  storeName: string;
  busyItemId: string | null;
  items: ItemRow[];
  onAdd: (catalogItemId: string) => void;
  onQtyChange: (catalogItemId: string, delta: number) => void;
}) {
  const [catalog, setCatalog] = useState<StoreCatalog | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const qtyByItem = useMemoQty(items);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setLoading(true);
      setError(null);
      const result = await getCatalogAction({ vertical, storeId, storeName });
      if (!active) return;
      setLoading(false);
      if (!result.ok) {
        setError(result.error);
        setCatalog(null);
        return;
      }
      setCatalog(result.data);
    });
    return () => {
      active = false;
    };
  }, [open, vertical, storeId, storeName]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Add from ${catalog?.storeName ?? storeName}`}
      description="Prices are snapshotted onto your cart line when you add."
      footer={
        <Button variant="secondary" className="w-full" onClick={onClose}>
          Done
        </Button>
      }
    >
      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl bg-danger/5 p-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
      {!loading && !error && catalog ? (
        <div className="space-y-3">
          {catalog.sections.map((section) => (
            <div key={section.title}>
              <h3 className="text-[11px] uppercase tracking-wide text-muted px-2">
                {section.title}
              </h3>
              <div className="space-y-2">
                {section.items.map((item) => (
                  <MenuItemCard
                    key={item.catalogItemId}
                    item={item}
                    busy={busyItemId === item.catalogItemId}
                    addedQty={qtyByItem.get(item.catalogItemId) ?? 0}
                    onAdd={() => onAdd(item.catalogItemId)}
                    onQtyChange={(id, delta) => onQtyChange(id, delta)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </Sheet>
  );
}

function useMemoQty(items: ItemRow[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const item of items) {
    map.set(
      item.catalog_item_id,
      (map.get(item.catalog_item_id) ?? 0) + item.qty,
    );
  }
  return map;
}
