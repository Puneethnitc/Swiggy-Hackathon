import type { HTMLAttributes } from "react";
import { cn } from "@/shared/lib/cn";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  tone?: "default" | "primary" | "mint";
}

const toneClasses = {
  default: "bg-surface-raised",
  primary: "bg-primary-soft",
  mint: "bg-mint-soft",
} as const;

export function Card({
  tone = "default",
  className,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded-card border border-border p-5 shadow-card",
        toneClasses[tone],
        className,
      )}
      {...props}
    />
  );
}
