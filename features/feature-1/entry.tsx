"use client";

import { Card } from "@/shared/ui/primitives/card";

export default function MessPassEntry({ subpath }: { subpath: string[] }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="rounded-pill bg-primary-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-primary-strong">
            Phase 1 stub
          </span>
          <h1 className="mt-3 text-3xl font-bold">MessPass</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Mess menu photo in, three Escape Deals under ₹120 out. This module is
            mounted by the shared shell; Dev A builds the flow inside{" "}
            <code className="rounded bg-surface-raised px-1.5 py-0.5 text-xs">
              features/feature-1/
            </code>
            .
          </p>
        </div>
        <span className="rounded-pill border border-border bg-surface-raised px-3 py-1.5 text-xs font-medium text-muted">
          /messpass{subpath.length ? `/${subpath.join("/")}` : ""}
        </span>
      </div>

      <Card className="bg-surface-raised">
        <h2 className="text-lg font-semibold">What Phase 2 will add here</h2>
        <ul className="mt-3 grid gap-2 text-sm text-muted sm:grid-cols-2">
          <li>Camera/file capture with client compression</li>
          <li>NIM vision parse into strict MessMenu JSON</li>
          <li>Mess score for the current meal window</li>
          <li>Exactly three deals at or under the price cap</li>
          <li>&quot;Order with friends&quot; URL handoff</li>
          <li>Scan history cached by image SHA-256</li>
        </ul>
        <p className="mt-4 rounded-xl bg-primary-soft px-3 py-2 text-xs text-primary-strong">
          Shared wrappers are ready: `shared/nim` for the photo and
          `shared/mcp/tools/food.ts` for the deals query.
        </p>
      </Card>
    </div>
  );
}
