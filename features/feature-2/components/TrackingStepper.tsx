"use client";

import { formatIst } from "@/shared/lib/time";
import type { TrackingResult } from "@/features/feature-2/lib/types";

type StepKey = "confirmed" | "preparing" | "picked" | "out" | "delivered" | "cancelled";

interface TrackingStep {
  key: StepKey;
  label: string;
  subLabel: string;
}

const STEPS: TrackingStep[] = [
  {
    key: "confirmed",
    label: "Order confirmed",
    subLabel: "Your group order has been placed",
  },
  {
    key: "preparing",
    label: "Preparing your order",
    subLabel: "The restaurant is getting your items ready",
  },
  {
    key: "picked",
    label: "Picked up",
    subLabel: "Delivery partner has picked up your order",
  },
  {
    key: "out",
    label: "Out for delivery",
    subLabel: "On the way to your delivery location",
  },
  {
    key: "delivered",
    label: "Delivered",
    subLabel: "Your order has been delivered",
  },
  {
    key: "cancelled",
    label: "Cancelled",
    subLabel: "The order was cancelled",
  },
];

function stepStatus(key: StepKey, current: StepKey): "pending" | "active" | "done" {
  const order: StepKey[] = [
    "confirmed",
    "preparing",
    "picked",
    "out",
    "delivered",
    "cancelled",
  ];
  const currentIndex = order.indexOf(key);
  const targetIndex = order.indexOf(current);
  if (currentIndex < targetIndex) return "done";
  if (currentIndex === targetIndex) return "active";
  return "pending";
}

function inferStep(tracking: TrackingResult): StepKey {
  if (tracking.cancelled) return "cancelled";
  if (tracking.delivered) return "delivered";
  const text = (tracking.statusText ?? "").toLowerCase();
  const eta = (tracking.etaText ?? "").toLowerCase();
  if (text.includes("pick") || text.includes("picked") || text.includes("rider")) {
    return "picked";
  }
  if (
    text.includes("out") ||
    text.includes("on the way") ||
    text.includes("deliver") ||
    eta.includes("min")
  ) {
    return "out";
  }
  if (text.includes("prepar") || text.includes("confirm") || text.includes("accepted")) {
    return "preparing";
  }
  return "confirmed";
}

interface TrackingStepperProps {
  tracking: TrackingResult | null;
}

export function TrackingStepper({ tracking }: TrackingStepperProps) {
  if (!tracking) return null;

  const currentStep = inferStep(tracking);
  const isTerminal =
    currentStep === "delivered" || currentStep === "cancelled";

  return (
    <div className="space-y-3">
      {/* Active step header */}
      <div
        className={`
          rounded-xl p-3 flex items-start gap-3
          ${currentStep === "cancelled"
            ? "border border-danger/30 bg-danger/5"
            : isTerminal
              ? "border border-mint/30 bg-mint/5"
              : "border border-primary/30 bg-primary/5"}
        `}
      >
        <div
          className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
            currentStep === "cancelled"
              ? "bg-danger text-white"
              : isTerminal
                ? "bg-mint text-white"
                : "bg-primary text-white"
          }`}
        >
          {currentStep === "cancelled" ? (
            <span className="text-xs font-bold">✕</span>
          ) : isTerminal ? (
            <span className="text-xs font-bold">✓</span>
          ) : (
            <span className="text-xs font-bold">›</span>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-ink">
            {currentStep === "cancelled"
              ? "Order cancelled"
              : isTerminal
                ? "Order delivered"
                : STEPS.find((s) => s.key === currentStep)?.label}
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {currentStep === "cancelled"
              ? "The order was cancelled. No payment was made."
              : isTerminal
                ? tracking.deliveryBy
                  ? `Delivered by ${formatIst(tracking.deliveryBy)}`
                  : "Your order has been delivered."
                : tracking.etaText
                  ? `Expected ${tracking.etaText}`
                  : STEPS.find((s) => s.key === currentStep)?.subLabel}
          </p>
        </div>
      </div>

      {/* Stepper timeline */}
      <div className="relative -mx-3">
        <div className="absolute left-2.5 top-2 bottom-2 w-0.5" />
        {STEPS.map((step, index) => {
          const status = stepStatus(step.key, currentStep);
          const isLast = index === STEPS.length - 1;
          return (
            <div key={step.key} className="relative z-10">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  status === "done"
                    ? "bg-mint text-white"
                    : status === "active"
                      ? "bg-primary text-white"
                      : "bg-surface border border-border text-muted"
                }`}
              >
                {status === "done" ? (
                  <span className="text-xs font-bold">✓</span>
                ) : status === "active" ? (
                  <span className="text-xs font-bold">›</span>
                ) : (
                  <span className="text-xs">{index + 1}</span>
                )}
              </div>
              {!isLast && (
                <div className="absolute -left-3.5 top-3.5 -z-0 h-0.5" />
              )}
              <div className="mt-1 text-[10px]">
                <p
                  className={`font-semibold ${
                    status === "done"
                      ? "text-mint"
                      : status === "active"
                        ? "text-primary-strong"
                        : "text-muted"
                  }`}
                >
                  {step.label}
                </p>
                <p className="text-[10px] text-muted">
                  {status === "done"
                    ? "Completed"
                    : status === "active"
                      ? "In progress"
                        : "Pending"}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {currentStep === "out" && tracking.etaText ? (
        <div className="rounded-lg border border-border bg-surface-raised p-2 text-center">
          <p className="text-xs font-semibold text-ink">
            Delivery partner is on the way
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            Estimated arrival: {tracking.etaText}
          </p>
        </div>
      ) : null}

      {currentStep === "delivered" && tracking.deliveryBy ? (
        <div className="rounded-lg border border-mint/30 bg-mint/5 p-2 text-center">
          <p className="text-xs font-semibold text-mint">
            Delivered by {formatIst(tracking.deliveryBy)}
          </p>
        </div>
      ) : null}
    </div>
  );
}
