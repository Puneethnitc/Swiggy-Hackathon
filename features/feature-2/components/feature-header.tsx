import Link from "next/link";
import type { ReactNode } from "react";
import { CAMPUS_PASS_LABEL } from "@/shared/config/demo";
import { Avatar } from "@/shared/ui/primitives/avatar";
import type { Actor } from "@/features/feature-2/lib/types";

export function FeatureHeader({
  actor,
  title,
  subtitle,
  actions,
  backHref,
  backLabel,
}: {
  actor: Actor;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <div className="space-y-3">
      {backHref ? (
        <Link
          href={backHref}
          className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-primary-strong"
        >
          ← {backLabel ?? "Back to campus orders"}
        </Link>
      ) : null}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="rounded-pill bg-mint-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-mint">
            {CAMPUS_PASS_LABEL}
          </span>
          <h1 className="mt-3 text-2xl font-bold sm:text-3xl">{title}</h1>
          {subtitle ? (
            <p className="mt-1 max-w-2xl text-sm text-muted">{subtitle}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          <span className="inline-flex items-center gap-2 rounded-pill border border-border bg-surface-raised px-3 py-1.5 text-xs">
            <Avatar name={actor.displayName} size="sm" />
            <span className="max-w-40 truncate font-semibold">
              {actor.displayName}
            </span>
            <span className="hidden text-muted sm:inline">
              · {actor.campusName}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
