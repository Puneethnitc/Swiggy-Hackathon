"use client";

import { useEffect, useState } from "react";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";

const STORAGE_KEY = "nutri:solo-cart:v1";

export interface NutriCartItem {
  id: string;
  name: string;
  restaurantName: string;
  priceRupees: number;
  qty: number;
  calories?: number | null;
  proteinG?: number | null;
}

export function addToNutriCart(item: Omit<NutriCartItem, "qty">) {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const current: NutriCartItem[] = raw ? JSON.parse(raw) : [];
    const existing = current.find((entry) => entry.id === item.id);
    const next = existing
      ? current.map((entry) =>
          entry.id === item.id ? { ...entry, qty: entry.qty + 1 } : entry,
        )
      : [...current, { ...item, qty: 1 }];
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("nutri-cart-updated"));
  } catch {
    // Ignore storage errors
  }
}

export function NutriCartPanel() {
  const [items, setItems] = useState<NutriCartItem[]>([]);
  const [placedRef, setPlacedRef] = useState<string | null>(null);

  useEffect(() => {
    function sync() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        setItems(raw ? JSON.parse(raw) : []);
      } catch {
        setItems([]);
      }
    }
    sync();
    window.addEventListener("nutri-cart-updated", sync);
    return () => window.removeEventListener("nutri-cart-updated", sync);
  }, []);

  function persist(next: NutriCartItem[]) {
    setItems(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }

  function changeQty(id: string, delta: number) {
    const next = items
      .map((item) =>
        item.id === id ? { ...item, qty: item.qty + delta } : item,
      )
      .filter((item) => item.qty > 0);
    persist(next);
    setPlacedRef(null);
  }

  function handleDemoCheckout() {
    const ref = `NUTRI-DEMO-${Math.floor(1000 + Math.random() * 9000)}`;
    setPlacedRef(ref);
    persist([]);
  }

  const subtotal = items.reduce(
    (sum, item) => sum + item.priceRupees * item.qty,
    0,
  );
  const totalProtein = items.reduce(
    (sum, item) => sum + (item.proteinG ?? 0) * item.qty,
    0,
  );
  const totalCalories = items.reduce(
    (sum, item) => sum + (item.calories ?? 0) * item.qty,
    0,
  );

  if (items.length === 0 && !placedRef) {
    return null;
  }

  return (
    <Card className="space-y-3 border-primary/25 p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-ink">My Nutri Cart</h3>
          <p className="text-xs text-muted">
            Personal solo cart (demo checkout, no real charge)
          </p>
        </div>
        {items.length > 0 ? (
          <button
            type="button"
            onClick={() => persist([])}
            className="text-xs font-medium text-muted hover:text-ink"
          >
            Clear
          </button>
        ) : null}
      </div>

      {placedRef ? (
        <div className="rounded-xl bg-mint-soft p-3 text-xs text-mint">
          <p className="font-bold">Demo order placed!</p>
          <p className="mt-0.5">
            Reference: <code className="font-semibold">{placedRef}</code> (no
            real payment was made).
          </p>
        </div>
      ) : null}

      {items.length > 0 ? (
        <>
          <ul className="space-y-2">
            {items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-surface px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{item.name}</p>
                  <p className="truncate text-muted">{item.restaurantName}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Decrease ${item.name}`}
                    onClick={() => changeQty(item.id, -1)}
                    className="grid size-6 place-items-center rounded-full border border-border bg-surface-raised font-bold hover:border-primary"
                  >
                    -
                  </button>
                  <span className="w-4 text-center font-semibold">
                    {item.qty}
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase ${item.name}`}
                    onClick={() => changeQty(item.id, 1)}
                    className="grid size-6 place-items-center rounded-full border border-border bg-surface-raised font-bold hover:border-primary"
                  >
                    +
                  </button>
                  <span className="w-12 text-right font-semibold">
                    ₹{Math.round(item.priceRupees * item.qty)}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
            <div className="space-y-0.5">
              <p className="font-bold text-ink">
                Total: ₹{Math.round(subtotal)}
              </p>
              {totalCalories > 0 || totalProtein > 0 ? (
                <p className="text-muted">
                  ~{Math.round(totalCalories)} kcal · ~{Math.round(totalProtein)}g
                  protein
                </p>
              ) : null}
            </div>
            <Button type="button" size="sm" onClick={handleDemoCheckout}>
              Place demo order
            </Button>
          </div>
        </>
      ) : null}
    </Card>
  );
}
