import { buttonStyles } from "@/shared/ui/primitives/button";
import type { SwiggyConnectionState } from "@/features/feature-3/lib/types";
import { cn } from "@/shared/lib/cn";

export function ConnectSwiggy({
  state,
  compact = false,
  className,
}: {
  state: SwiggyConnectionState;
  compact?: boolean;
  className?: string;
}) {
  if (state.status === "connected") {
    return (
      <div
        className={cn(
          "flex flex-wrap items-center gap-2 text-xs text-muted",
          className,
        )}
      >
        <span className="inline-flex items-center gap-1.5 rounded-pill bg-mint-soft px-2.5 py-1 font-semibold text-mint">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-mint" />
          Swiggy connected
        </span>
        {!compact ? (
          <span>Live Food, Instamart, and Dineout search is enabled.</span>
        ) : null}
      </div>
    );
  }

  if (state.status === "config-error") {
    return (
      <div
        className={cn(
          "rounded-xl border border-danger/20 bg-danger/5 p-3 text-sm text-danger",
          className,
        )}
      >
        {state.message ?? "Swiggy live configuration is missing."}
      </div>
    );
  }

  const reconnect = state.status === "reconnect";
  return (
    <div
      className={cn(
        "rounded-card border border-border bg-surface-raised p-4",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            {reconnect ? "Swiggy session needs reconnecting" : "Connect Swiggy"}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            {state.message ??
              "Live recommendations need your Swiggy authorization. No mock options are shown."}
          </p>
        </div>
        <form action="/api/auth/swiggy/connect" method="get">
          <button
            type="submit"
            className={buttonStyles(reconnect ? "primary" : "secondary", "sm")}
          >
            {reconnect ? "Reconnect Swiggy" : "Connect Swiggy"}
          </button>
        </form>
      </div>
      {!compact ? (
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          After approval, Swiggy&apos;s shared callback returns to the campus
          app. Open NutriMate again from the navigation to continue.
        </p>
      ) : null}
    </div>
  );
}
