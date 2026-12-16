import { cn } from "@/shared/lib/cn";

const STEPS = [
  {
    key: "account",
    label: "Sign in / Sign up",
    hint: "Campus email + access code",
  },
  {
    key: "campus",
    label: "Connect campus",
    hint: "Matched from your email domain",
  },
  {
    key: "swiggy",
    label: "Connect Swiggy",
    hint: "One-time phone + OTP",
  },
] as const;

/**
 * Three-step onboarding track. `active` is the 1-based step the user is on;
 * earlier steps render as done.
 */
export function OnboardingSteps({ active }: { active: number }) {
  return (
    <ol className="grid gap-2 sm:grid-cols-3">
      {STEPS.map((step, index) => {
        const position = index + 1;
        const done = position < active;
        const current = position === active;
        return (
          <li
            key={step.key}
            className={cn(
              "rounded-2xl border px-3 py-2.5",
              current
                ? "border-primary/30 bg-primary-soft"
                : done
                  ? "border-mint/30 bg-mint-soft"
                  : "border-border bg-surface-raised",
            )}
          >
            <span className="flex items-center gap-2 text-sm font-semibold">
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold",
                  current
                    ? "bg-primary text-white"
                    : done
                      ? "bg-mint text-white"
                      : "bg-surface text-muted",
                )}
              >
                {done ? "✓" : position}
              </span>
              {step.label}
            </span>
            <p className="mt-1 pl-8 text-xs text-muted">{step.hint}</p>
          </li>
        );
      })}
    </ol>
  );
}