"use client";

import { useEffect, useState } from "react";
import { cn } from "@/shared/lib/cn";
import { formatCountdown, secondsUntil } from "@/shared/lib/time";

export interface TimerProps {
  closesAt: string;
  className?: string;
  onExpire?: () => void;
}

/**
 * Display-only countdown. Server timestamps remain authoritative; this never
 * decides whether an order is locked.
 */
export function Timer({ closesAt, className, onExpire }: TimerProps) {
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => {
      const next = secondsUntil(closesAt);
      setRemaining(next);
      if (next === 0) onExpire?.();
    };
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [closesAt, onExpire]);

  return (
    <span
      className={cn("tabular-nums font-semibold", className)}
      aria-live="polite"
      aria-label="Time left"
    >
      {remaining === null ? "—" : formatCountdown(remaining)}
    </span>
  );
}
