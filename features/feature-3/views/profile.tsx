"use client";

import type { NutriState } from "@/features/feature-3/lib/types";
import { ProfileForm } from "@/features/feature-3/components/profile-form";

type ReadyState = Extract<NutriState, { status: "ready" }>;

export function ProfileView({
  state,
  onRefresh,
}: {
  state: ReadyState;
  onRefresh: () => Promise<void>;
}) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Profile &amp; targets
        </h1>
        <p className="mt-0.5 text-sm text-muted">
          Signed in as {state.actor.email} · {state.actor.campusName}
        </p>
      </div>

      <ProfileForm profile={state.profile} onSaved={onRefresh} />
    </div>
  );
}
