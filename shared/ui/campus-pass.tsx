"use client";

import { useActionState } from "react";
import {
  signInWithCampusPass,
  type CampusPassState,
} from "@/shared/auth/actions";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";

const initialState: CampusPassState = { status: "idle" };

export function CampusPassCard({
  domains,
  highlight,
}: {
  domains: string[];
  highlight?: boolean;
}) {
  const [state, action, pending] = useActionState(
    signInWithCampusPass,
    initialState,
  );

  return (
    <Card
      tone={highlight ? "primary" : "default"}
      className={highlight ? "border-primary/30" : undefined}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Campus pass (demo)</h2>
          <p className="mt-1 max-w-xl text-sm text-muted">
            Enter a campus email and the fixed demo OTP to unlock the student
            profile. This is a local demo gate, not Swiggy Student Rewards.
          </p>
        </div>
        <span className="rounded-pill bg-surface-raised px-3 py-1 text-[11px] font-semibold text-muted">
          {domains.join(" · ")}
        </span>
      </div>

      <form action={action} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="mb-1 block font-medium">College email</span>
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@demo.edu"
            className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm outline-none focus:border-primary"
          />
        </label>
        <label className="block text-sm">
          <span className="mb-1 block font-medium">Demo OTP</span>
          <input
            name="otp"
            inputMode="numeric"
            required
            autoComplete="one-time-code"
            placeholder="6-digit demo code"
            className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm outline-none focus:border-primary"
          />
        </label>
        <label className="block text-sm sm:col-span-2">
          <span className="mb-1 block font-medium">
            Display name <span className="text-muted">(optional)</span>
          </span>
          <input
            name="displayName"
            autoComplete="name"
            placeholder="Aarav M."
            className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm outline-none focus:border-primary"
          />
        </label>

        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={pending}>
            {pending ? "Checking…" : "Get campus pass"}
          </Button>
          <span className="text-xs text-muted">
            Seeded demo accounts use @demo.edu.
          </span>
        </div>
      </form>

      {state.status === "error" && state.message ? (
        <p role="alert" className="mt-3 text-sm font-medium text-danger">
          {state.message}
        </p>
      ) : null}
      {state.status === "success" && state.message ? (
        <p role="status" className="mt-3 text-sm font-medium text-mint">
          {state.message}
        </p>
      ) : null}
    </Card>
  );
}
