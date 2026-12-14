import { cn } from "@/shared/lib/cn";
import type { OrderStatus } from "@/features/feature-2/lib/types";

const styles: Record<OrderStatus, string> = {
  OPEN: "bg-mint-soft text-mint",
  LOCKED: "bg-primary-soft text-primary-strong",
  PLACED: "bg-primary text-white",
  COMPLETED: "bg-surface text-muted",
  CANCELLED: "bg-danger/10 text-danger",
};

const labels: Record<OrderStatus, string> = {
  OPEN: "Open · join now",
  LOCKED: "Locked · paying",
  PLACED: "Placed",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export function StatusPill({ status }: { status: string }) {
  const known: OrderStatus =
    status === "LOCKED" ||
    status === "PLACED" ||
    status === "COMPLETED" ||
    status === "CANCELLED"
      ? status
      : "OPEN";
  return (
    <span
      className={cn(
        "rounded-pill px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide",
        styles[known],
      )}
    >
      {labels[known]}
    </span>
  );
}

export function VerticalPill({ vertical }: { vertical: string }) {
  const instamart = vertical === "instamart";
  return (
    <span
      className={cn(
        "rounded-pill px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide",
        instamart ? "bg-mint-soft text-mint" : "bg-primary-soft text-primary-strong",
      )}
    >
      {instamart ? "Instamart" : "Food"}
    </span>
  );
}
