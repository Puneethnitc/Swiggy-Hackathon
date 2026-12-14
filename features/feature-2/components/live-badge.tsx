"use client";

import { Button } from "@/shared/ui/primitives/button";
import type { LiveMode } from "@/features/feature-2/lib/types";

export function LiveBadge({
  mode,
  onRetry,
}: {
  mode: LiveMode;
  onRetry: () => void;
}) {
  if (mode === "live") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-pill border border-mint/30 bg-mint-soft px-3 py-1 text-[11px] font-semibold text-mint">
        <span className="size-1.5 rounded-pill bg-mint" aria-hidden="true" />
        Live · updates instantly
      </span>
    );
  }
  if (mode === "connecting") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-pill border border-border bg-surface-raised px-3 py-1 text-[11px] font-semibold text-muted">
        Connecting live updates…
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-2 rounded-pill border border-warning/30 bg-warning/5 px-3 py-1 text-[11px] font-semibold text-warning">
      Realtime dropped · polling every 3s
      <Button
        variant="ghost"
        size="sm"
        className="min-h-6 px-1 text-[11px] text-warning"
        onClick={onRetry}
      >
        Retry
      </Button>
    </span>
  );
}
