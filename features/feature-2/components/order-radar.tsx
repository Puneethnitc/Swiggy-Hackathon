"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatPaise } from "@/shared/lib/money";
import { cn } from "@/shared/lib/cn";
import { buttonStyles } from "@/shared/ui/primitives/button";
import { Timer } from "@/shared/ui/primitives/timer";
import { splitGroupLabel } from "@/features/feature-2/lib/group-label";
import type { DiscoveryEntry } from "@/features/feature-2/lib/types";

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function pinPosition(
  orderId: string,
  index: number,
  total: number,
): { xPct: number; yPct: number } {
  const hash = hashString(orderId);
  const baseAngle = total > 0 ? (index / total) * Math.PI * 2 : 0;
  const jitter = ((hash % 360) / 360 - 0.5) * 0.5;
  const angle = baseAngle + jitter - Math.PI / 3;
  const radiusPct = 22 + ((hash >> 8) % 19);
  return {
    xPct: 50 + Math.cos(angle) * radiusPct,
    yPct: 50 + Math.sin(angle) * radiusPct,
  };
}

export function OrderRadar({
  entries,
  campusName,
  createHref = "/group-orders/new",
}: {
  entries: DiscoveryEntry[];
  campusName: string;
  createHref?: string;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const pins = useMemo(
    () =>
      entries.map((entry, index) => {
        const { groupName, location } = splitGroupLabel(
          entry.order.delivery_location,
          entry.order.store_name,
        );
        return {
          entry,
          groupName,
          location,
          ...pinPosition(entry.order.id, index, entries.length),
        };
      }),
    [entries],
  );

  return (
    <section
      aria-label="Campus group order map"
      className="rounded-[24px] border border-border bg-surface-raised p-5 shadow-[0_6px_24px_rgb(28_28_28_/_0.05)] sm:p-6"
    >
      <div className="grid items-center gap-6 lg:grid-cols-[340px_1fr]">
        {/* Calm light campus radar map */}
        <div className="relative mx-auto aspect-square w-full max-w-[310px] overflow-hidden rounded-full border border-primary/15 bg-[radial-gradient(circle_at_center,#fff4ec_0%,#fffaf6_55%,#f8f8f8_100%)]">
          {/* Soft map grid */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(255,82,0,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,82,0,0.06) 1px, transparent 1px)",
              backgroundSize: "34px 34px",
            }}
          />

          {/* Calm concentric rings */}
          {[78, 54, 30].map((size) => (
            <div
              key={size}
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-primary/20"
              style={{ width: `${size}%`, height: `${size}%` }}
            />
          ))}

          {/* Gentle rotating radar wash */}
          <div
            aria-hidden="true"
            className="radar-sweep pointer-events-none absolute inset-0 origin-center rounded-full"
            style={{
              background:
                "conic-gradient(from 0deg, rgba(255,82,0,0.14) 0deg, rgba(255,82,0,0.03) 50deg, transparent 90deg)",
            }}
          />

          {/* Center campus hub */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
          >
            <span className="relative flex size-4 items-center justify-center">
              <span className="radar-ping absolute inline-flex size-full rounded-full bg-primary/40" />
              <span className="relative inline-flex size-3.5 rounded-full bg-primary ring-2 ring-white" />
            </span>
            <span className="mt-1 rounded-pill bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-ink shadow-sm ring-1 ring-border">
              You
            </span>
          </div>

          {/* Clickable group pins -> navigate straight to that cart */}
          {pins.map(({ entry, groupName, xPct, yPct }) => {
            const isHovered = hoveredId === entry.order.id;
            const isFood = entry.order.vertical === "food";
            const label = groupName || entry.order.store_name;
            return (
              <Link
                key={entry.order.id}
                href={`/group-orders/${entry.order.id}`}
                onMouseEnter={() => setHoveredId(entry.order.id)}
                onMouseLeave={() => setHoveredId(null)}
                onFocus={() => setHoveredId(entry.order.id)}
                onBlur={() => setHoveredId(null)}
                aria-label={`Open ${label} group cart`}
                style={{ left: `${xPct}%`, top: `${yPct}%` }}
                className={cn(
                  "group absolute z-20 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  isHovered ? "z-30 scale-110" : "hover:scale-105",
                )}
              >
                <span
                  className={cn(
                    "flex size-8 items-center justify-center rounded-full text-xs font-extrabold text-white shadow-md ring-2 ring-white",
                    isFood ? "bg-primary" : "bg-mint",
                  )}
                >
                  {entry.memberCount}
                </span>
                <span
                  className={cn(
                    "mt-1 max-w-[110px] truncate rounded-pill bg-white px-2 py-0.5 text-[10px] font-semibold text-ink shadow-sm ring-1 transition-colors",
                    isHovered ? "ring-primary/50 text-primary-strong" : "ring-border",
                  )}
                >
                  {label}
                </span>
              </Link>
            );
          })}
        </div>

        {/* Clear side-by-side active groups list */}
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="relative flex size-2">
                  <span className="radar-ping absolute inline-flex size-full rounded-full bg-mint/60" />
                  <span className="relative inline-flex size-2 rounded-full bg-mint" />
                </span>
                <h2 className="text-base font-bold text-ink">
                  Active groups near you
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-muted">
                Tap any pin on the map or a group below to open its cart.
              </p>
            </div>
            <span className="rounded-pill bg-primary-soft px-3 py-1 text-xs font-semibold text-primary-strong">
              {entries.length} live · {campusName}
            </span>
          </div>

          {pins.length > 0 ? (
            <ul className="max-h-[260px] space-y-2 overflow-y-auto pr-1 [scrollbar-width:thin]">
              {pins.map(({ entry, groupName, location }) => {
                const isHovered = hoveredId === entry.order.id;
                const isFood = entry.order.vertical === "food";
                const sharePaise = Math.round(
                  entry.order.delivery_fee_paise /
                    Math.max(1, entry.memberCount + 1),
                );
                return (
                  <li key={entry.order.id}>
                    <Link
                      href={`/group-orders/${entry.order.id}`}
                      onMouseEnter={() => setHoveredId(entry.order.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      className={cn(
                        "flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition-colors",
                        isHovered
                          ? "border-primary/40 bg-primary-soft/60"
                          : "border-border bg-surface hover:border-primary/30",
                      )}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <span
                          className={cn(
                            "flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white",
                            isFood ? "bg-primary" : "bg-mint",
                          )}
                        >
                          {entry.memberCount}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-ink">
                            {groupName || entry.order.store_name}
                          </p>
                          <p className="truncate text-xs text-muted">
                            {groupName ? `${entry.order.store_name} · ` : ""}
                            {location}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-xs font-bold text-mint">
                          {formatPaise(sharePaise)} fee
                        </p>
                        {entry.order.status === "OPEN" ? (
                          <Timer
                            closesAt={entry.order.closes_at}
                            className="text-[11px] text-muted"
                          />
                        ) : (
                          <span className="text-[11px] font-semibold text-primary-strong">
                            Locked
                          </span>
                        )}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-surface p-5 text-center sm:text-left">
              <p className="text-sm font-semibold text-ink">
                No active groups right now
              </p>
              <p className="mt-1 text-xs text-muted">
                Start one and it will appear calmly on the map and in this list
                for classmates on {campusName}.
              </p>
              <Link
                href={createHref}
                className={cn(buttonStyles("primary", "sm"), "mt-3")}
              >
                Start a group order
              </Link>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-primary" />
              Food (number = members)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-mint" />
              Instamart
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
