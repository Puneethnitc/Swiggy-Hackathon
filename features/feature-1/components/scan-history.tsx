"use client";

import { Card } from "@/shared/ui/primitives/card";
import type { ScanHistoryEntry } from "@/features/feature-1/lib/local-history";
import type { StoredScanResult } from "@/features/feature-1/lib/schema";

export function ScanHistory({
  entries,
  onSelect,
}: {
  entries: ScanHistoryEntry[];
  onSelect(result: StoredScanResult): void;
}) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Recent scans</h2>
          <p className="mt-1 text-xs text-muted">Last five results on this device. No photos are stored.</p>
        </div>
        <span className="rounded-pill bg-surface px-2.5 py-1 text-xs font-medium text-muted">{entries.length}/5</span>
      </div>
      {entries.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted">Your first menu scan will appear here.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {entries.map(({ result }) => (
            <li key={result.imageHash}>
              <button
                type="button"
                onClick={() => onSelect({ ...result, cached: true })}
                className="w-full rounded-xl border border-border bg-surface p-3 text-left transition-colors hover:border-primary/40"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{result.menu.messName}</span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {result.worstMeal.mealName} · {result.worstMeal.score}/100 · {result.worstMeal.verdict}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-[11px] text-muted">
                    {new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(new Date(result.scannedAt))}
                    {result.menuSource !== "live" ? <span className="mt-1 block font-semibold text-amber-800">Demo menu</span> : null}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
