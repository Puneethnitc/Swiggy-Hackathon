"use client";

import { Card } from "@/shared/ui/primitives/card";

export default function ComingSoonEntry({ subpath }: { subpath: string[] }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="rounded-pill bg-surface-raised px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
            Reserved · Phase 3
          </span>
          <h1 className="mt-3 text-3xl font-bold">Coming Soon</h1>
          <p className="mt-2 max-w-2xl text-muted">
            The third tab is deliberately reserved. It stays a placeholder until
            the two product features are merged and rehearsed.
          </p>
        </div>
        <span className="rounded-pill border border-border bg-surface-raised px-3 py-1.5 text-xs font-medium text-muted">
          /coming-soon{subpath.length ? `/${subpath.join("/")}` : ""}
        </span>
      </div>

      <Card tone="primary" className="border-primary/25">
        <p className="text-sm font-semibold text-primary-strong">
          One shell, three slots.
        </p>
        <p className="mt-2 text-sm text-muted">
          The registry already knows this feature exists, so turning it on later
          is a status flip — not a new route or a new shell.
        </p>
      </Card>
    </div>
  );
}
