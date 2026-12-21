"use client";

import { useActionState, useState } from "react";
import {
  signInWithCampusPass,
  type CampusPassState,
} from "@/shared/auth/actions";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { cn } from "@/shared/lib/cn";

const initialState: CampusPassState = { status: "idle" };

type AuthMode = "login" | "signup";

const MODES: Array<{ key: AuthMode; label: string }> = [
  { key: "signup", label: "Sign up" },
  { key: "login", label: "Log in" },
];

export function CampusPassCard({
  domains,
  highlight,
}: {
  domains: string[];
  highlight?: boolean;
}) {
  const [mode, setMode] = useState<AuthMode>("signup");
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
          <h2 className="text-lg font-semibold">
            {mode === "signup" ? "Create your campus account" : "Log back in"}
          </h2>
          <p className="mt-1 max-w-xl text-sm text-muted">
            {mode === "signup"
              ? "Sign up with your campus email — your campus is matched automatically from the email domain."
              : "Log in with the campus email and access code you signed up with."}
          </p>
        </div>
        <span className="rounded-pill bg-surface-raised px-3 py-1 text-[11px] font-semibold text-muted">
          {domains.join(" · ")}
        </span>
      </div>

      <div
        className="mt-4 inline-flex rounded-pill border border-border bg-surface-raised p-1"
        role="tablist"
        aria-label="Login or sign up"
      >
        {MODES.map((option) => (
          <button
            key={option.key}
            type="button"
            role="tab"
            aria-selected={mode === option.key}
            onClick={() => setMode(option.key)}
            className={cn(
              "rounded-pill px-4 py-1.5 text-sm font-semibold transition-colors",
              mode === option.key
                ? "bg-primary text-white"
                : "text-muted hover:text-ink",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      <form action={action} className="mt-4 grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="mode" value={mode} />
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
          <span className="mb-1 block font-medium">Access code</span>
          <input
            name="otp"
            inputMode="numeric"
            required
            autoComplete="one-time-code"
            placeholder="6-digit access code"
            className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm outline-none focus:border-primary"
          />
        </label>
        {mode === "signup" ? (
          <>
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1 block font-medium">College name</span>
              <input
                name="collegeName"
                required
                autoComplete="organization"
                placeholder="e.g. NIT Calicut"
                className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm outline-none focus:border-primary"
              />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1 block font-medium">
                Your name <span className="text-muted">(optional)</span>
              </span>
              <input
                name="displayName"
                autoComplete="name"
                placeholder="Your name"
                className="min-h-11 w-full rounded-xl border border-border bg-surface-raised px-3 text-sm outline-none focus:border-primary"
              />
            </label>
          </>
        ) : null}

        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" disabled={pending}>
            {pending
              ? mode === "signup"
                ? "Creating account…"
                : "Signing in…"
              : mode === "signup"
                ? "Sign up & connect campus"
                : "Log in"}
          </Button>
          <span className="text-xs text-muted">
            Use a campus email ending in {domains.join(" or ")}.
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