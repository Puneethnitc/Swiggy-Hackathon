"use client";

import Link from "next/link";
import { useCallback } from "react";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { cn } from "@/shared/lib/cn";
import { DealCard } from "@/features/feature-1/components/deal-card";
import type { AnalyzeResult, Deal } from "@/features/feature-1/lib/types";

interface ResultsViewProps {
  result: AnalyzeResult;
  onRescan: () => void;
}

export function ResultsView({ result, onRescan }: ResultsViewProps) {
  const { menu, deals, demo, verdict } = result;

  const handleOrderWithFriends = useCallback(
    (deal: Deal) => {
      const params = new URLSearchParams({
        storeId: deal.restaurant,
        storeName: deal.restaurant,
        itemId: deal.id,
        itemName: deal.name,
        price: String(deal.pricePaise),
      });
      void (window as Window & { location: Location }).location.assign(
        `/group-orders/new?${params.toString()}`,
      );
    },
    [],
  );

  return (
    <div className="space-y-5 max-w-2xl">
      {/* Mess verdict banner */}
      <Card
        tone={
          verdict.startsWith("Escape") ? "primary" : "default"
        }
        className={cn(
          verdict.startsWith("Escape")
            ? "border-primary/25 bg-primary-soft"
            : "",
        )}
      >
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="text-3xl"
          >
            {verdict.startsWith("Escape") ? "🚨" : "✅"}
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-ink">
              {menu.messName} · {menu.day}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {verdict}
            </p>
            <p className="mt-2 text-[11px] text-muted">
              {menu.meals.map((m) => `${m.name} (${m.window})`).join(" · ")}
            </p>
            {demo && (
              <p className="mt-2 text-[10px] text-primary-strong font-medium">
                Demo menu (NIM mock / fallback used)
              </p>
            )}
          </div>
        </div>
      </Card>

      {/* Deals */}
      {deals.length > 0 ? (
        <>
          <h2 className="text-lg font-bold text-ink flex items-center gap-2">
            <span aria-hidden="true">🍲</span>
            Escape Deals under ₹120
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {deals.map((deal) => (
              <DealCard key={deal.id} deal={deal} onAdd={handleOrderWithFriends} />
            ))}
          </div>
        </>
      ) : (
        <Card>
          <p className="text-sm text-muted">
            No escape-worthy meal detected. The mess looks fine today.
          </p>
        </Card>
      )}

      <div className="flex gap-2">
        <Button variant="ghost" size="sm" onClick={onRescan}>
          Scan another menu
        </Button>
        <Link
          href="/group-orders"
          className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-primary-strong hover:underline"
        >
          Browse campus orders →
        </Link>
      </div>
    </div>
  );
}
