"use client";

import Link from "next/link";

export function LocationHeader({
  location,
  onChange,
}: {
  location: string;
  onChange: () => void;
}) {
  return (
    <div
      className="flex items-center gap-2 px-4 py-3 safe-top bg-surface-raised border-b border-border"
    >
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
        <button
          onClick={onChange}
          className="w-full flex items-start gap-1 text-left"
        >
          <p className="text-sm font-semibold text-ink truncate">
            {location}
          </p>
          <p className="text-[10px] text-muted">
            Change address
          </p>
        </button>
      </div>
      <div className="flex items-center gap-1 ml-2">
        <Link
          href="/api/auth/swiggy/connect"
          className="px-2.5 py-1.5 rounded-xl border border-primary text-[10px] font-bold text-primary hover:bg-primary-soft transition-colors"
        >
          Swiggy Connect
        </Link>
      </div>
    </div>
  );
}
