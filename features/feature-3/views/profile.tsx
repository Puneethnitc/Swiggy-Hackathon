"use client";

import { useState } from "react";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import type { NutriMateState } from "@/features/feature-3/lib/types";
import { ProfileForm } from "@/features/feature-3/components/profile-form";
import { deleteNutriMateData } from "@/features/feature-3/server/actions";

type ReadyState = Extract<NutriMateState, { status: "ready" }>;

export function ProfileView({
  state,
  onRefresh,
}: {
  state: ReadyState;
  onRefresh: () => Promise<void>;
}) {
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccess, setDeleteSuccess] = useState<string | null>(null);
  const [formVersion, setFormVersion] = useState(0);

  async function handleDeleteData() {
    setDeleteError(null);
    setDeleteSuccess(null);
    const confirmed = window.confirm(
      "Delete all NutriMate data (profile, targets, meals, chat, recommendations, and notifications)? This cannot be undone.",
    );
    if (!confirmed) return;
    setDeleting(true);
    try {
      const result = await deleteNutriMateData();
      if (!result.ok) {
        setDeleteError(result.error);
        return;
      }
      setDeleteSuccess("Your NutriMate data was deleted.");
      setFormVersion((version) => version + 1);
      await onRefresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Profile & targets
        </h1>
        <p className="mt-0.5 text-sm text-muted">
          Signed in as {state.actor.email} · {state.actor.campusName}
        </p>
      </div>

      <ProfileForm
        key={formVersion}
        profile={state.profile}
        onSaved={onRefresh}
      />

      <Card className="p-4 text-xs leading-relaxed text-muted">
        <p className="text-sm font-semibold text-ink">How NutriMate uses data</p>
        <ul className="mt-2 space-y-1">
          <li>
            • Profile, meal logs, chat messages, recommendations, and
            notifications are stored in user-scoped Supabase tables protected by{" "}
            <code>auth.uid()</code> RLS.
          </li>
          <li>
            • Meal estimates use NVIDIA NIM live calls plus a small sourced
            food-composition reference; values are clearly labeled estimates.
          </li>
          <li>
            • Live recommendations come only from live Swiggy MCP wrappers. No
            mock catalog, fake prices, fake offers, or fake stock are used.
          </li>
          <li>
            • Meal photos are not stored as files. Only a SHA-256 fingerprint is
            stored when photo fingerprint storage is enabled.
          </li>
          <li>
            • Ordering, table booking, payments, and Swiggy order-history import
            are not enabled in this version.
          </li>
        </ul>
      </Card>

      <Card className="border-danger/20 p-4 sm:p-5">
        <h2 className="text-sm font-semibold">Delete my NutriMate data</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Removes your NutriMate profile, targets, meal diary, chat thread,
          saved recommendations, notifications, and any imported-order rows in
          this feature. Your campus account is not deleted.
        </p>
        {deleteError ? (
          <p role="alert" className="mt-2 text-sm font-medium text-danger">
            {deleteError}
          </p>
        ) : null}
        {deleteSuccess ? (
          <p role="status" className="mt-2 text-sm font-medium text-mint">
            {deleteSuccess}
          </p>
        ) : null}
        <div className="mt-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void handleDeleteData()}
            disabled={deleting}
          >
            {deleting ? "Deleting…" : "Delete my NutriMate data"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
