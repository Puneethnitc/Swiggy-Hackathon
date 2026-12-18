import { cn } from "@/shared/lib/cn";

export function LiveDataBadge({
  children = "Live Swiggy data",
  tone = "mint",
  className,
}: {
  children?: React.ReactNode;
  tone?: "mint" | "primary" | "neutral" | "warning";
  className?: string;
}) {
  const toneClass = {
    mint: "bg-mint-soft text-mint",
    primary: "bg-primary-soft text-primary-strong",
    neutral: "bg-surface text-muted",
    warning: "bg-warning/15 text-warning",
  }[tone];
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-pill px-2.5 py-1 text-[11px] font-semibold leading-tight",
        toneClass,
        className,
      )}
    >
      {children}
    </span>
  );
}
