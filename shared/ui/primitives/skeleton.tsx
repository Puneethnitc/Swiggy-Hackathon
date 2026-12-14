import { cn } from "@/shared/lib/cn";

export function Skeleton({
  className,
  label = "Loading",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <span
      role="status"
      aria-label={label}
      className={cn(
        "block animate-pulse rounded-xl bg-border/70",
        className,
      )}
    />
  );
}
