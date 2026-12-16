"use client";

import Link from "next/link";

export function LocationHeader({ location }: { location: string }) {
  return (
    <div className="flex items-center gap-2 px-4 py-3 safe-top bg-surface-raised border-b border-border">
      <Link
        href="/"
        className="p-2 rounded-xl bg-surface-raised text-muted hover:text-ink transition-colors"
      >
        ←
      </Link>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-muted uppercase tracking-wide">
          Deliver to
        </p>
        <p className="text-sm font-semibold text-ink truncate">{location}</p>
      </div>
    </div>
  );
}