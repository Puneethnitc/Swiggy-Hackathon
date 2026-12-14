"use client";

import { CAMPUS_PASS_LABEL } from "@/shared/config/demo";
import { CampusPassCard } from "@/shared/ui/campus-pass";
import { Button } from "@/shared/ui/primitives/button";

export function CampusGate({
  domains,
  onCheck,
}: {
  domains: string[];
  onCheck: () => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-pill bg-mint-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-mint">
          {CAMPUS_PASS_LABEL}
        </span>
        <span className="text-xs text-muted">
          Group orders are visible only on your campus.
        </span>
      </div>
      <CampusPassCard domains={domains} highlight />
      <p className="text-sm text-muted">
        This page checks for your pass automatically every few seconds. If you
        just signed in, wait a moment or check now.
      </p>
      <Button variant="secondary" onClick={onCheck}>
        Check my campus pass
      </Button>
    </div>
  );
}
