"use client";

import { Card } from "@/shared/ui/primitives/card";

export default function GroupOrdersEntry({ subpath }: { subpath: string[] }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="rounded-pill bg-mint-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-mint">
            Phase 1 stub
          </span>
          <h1 className="mt-3 text-3xl font-bold">Campus Group Orders</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Discover students ordering from the same campus, join their cart,
            split delivery, and place one combined Swiggy order. Dev B builds the
            flow inside{" "}
            <code className="rounded bg-surface-raised px-1.5 py-0.5 text-xs">
              features/feature-2/
            </code>
            .
          </p>
        </div>
        <span className="rounded-pill border border-border bg-surface-raised px-3 py-1.5 text-xs font-medium text-muted">
          /group-orders{subpath.length ? `/${subpath.join("/")}` : ""}
        </span>
      </div>

      <Card className="bg-surface-raised">
        <h2 className="text-lg font-semibold">What Phase 2 will add here</h2>
        <ul className="mt-3 grid gap-2 text-sm text-muted sm:grid-cols-2">
          <li>Campus feed of active orders</li>
          <li>Join/leave and a shared cart</li>
          <li>Server-authoritative timer and lock</li>
          <li>Exact paise split with remainder to host</li>
          <li>Simulated, clearly labeled payments</li>
          <li>Host places one combined MCP order</li>
        </ul>
        <p className="mt-4 rounded-xl bg-mint-soft px-3 py-2 text-xs text-mint">
          Supabase clients, RLS, realtime publication, and the MCP cart wrappers
          are pre-wired. Phase 2 accepts the MessPass handoff only through{" "}
          <code>
            /group-orders/new?storeId=&amp;storeName=&amp;itemId=&amp;itemName=&amp;price=
          </code>
          .
        </p>
      </Card>
    </div>
  );
}
