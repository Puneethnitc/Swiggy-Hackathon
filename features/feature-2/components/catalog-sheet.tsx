"use client";

import { useEffect, useState } from "react";
import { formatPaise } from "@/shared/lib/money";
import { Button } from "@/shared/ui/primitives/button";
import { Skeleton } from "@/shared/ui/primitives/skeleton";
import { Sheet } from "@/shared/ui/primitives/sheet";
import type {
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
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  vertical: Vertical;
  storeId: string;
  storeName: string;
  busyItemId: string | null;
  onAdd: (catalogItemId: string) => void;
}) {
  const [catalog, setCatalog] = useState<StoreCatalog | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        <ul className="space-y-2">
          {catalog.items.map((item) => (
            <li
              key={item.catalogItemId}
              className="flex items-center justify-between gap-3 rounded-xl border border-border p-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{item.name}</p>
                <p className="text-xs text-muted">
                  {formatPaise(item.unitPricePaise)}
                </p>
              </div>
              <Button
                size="sm"
                disabled={busyItemId === item.catalogItemId}
                onClick={() => onAdd(item.catalogItemId)}
              >
                {busyItemId === item.catalogItemId ? "Adding…" : "Add"}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </Sheet>
  );
}
