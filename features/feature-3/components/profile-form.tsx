"use client";

import { useMemo, useState } from "react";
import { formatPaise } from "@/shared/lib/money";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import {
  DEFAULT_PROFILE_DRAFT,
  draftFromProfile,
} from "@/features/feature-3/lib/profile-draft";
import {
  activityLabels,
  calculateTargets,
  goalLabels,
} from "@/features/feature-3/lib/targets";
import type {
  ActivityLevel,
  Diet,
  Feature3Profile,
  Goal,
  ProfileDraft,
  Sex,
} from "@/features/feature-3/lib/types";
import { saveNutriMateProfile } from "@/features/feature-3/server/actions";

const inputClass =
  "min-h-11 w-full min-w-0 rounded-xl border border-border bg-surface-raised px-3 text-sm outline-none focus:border-primary";
const labelClass = "block text-sm";
const labelTextClass = "mb-1 block font-medium";

function nullableNumber(value: string): number | null {
  if (value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function paiseToRupeesInput(paise: number): string {
  return paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
}

function rupeesToPaise(value: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

export function ProfileForm({
  profile,
  onSaved,
}: {
  profile: Feature3Profile | null;
  onSaved: () => Promise<void> | void;
}) {
  const [draft, setDraft] = useState<ProfileDraft>(() =>
    profile ? draftFromProfile(profile) : DEFAULT_PROFILE_DRAFT,
  );
  const [allergiesText, setAllergiesText] = useState(
    (profile?.allergies ?? []).join(", "),
  );
  const [restrictionsText, setRestrictionsText] = useState(
    (profile?.restrictions ?? []).join(", "),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const targets = useMemo(
    () =>
      calculateTargets({
        age: draft.age,
        heightCm: draft.heightCm,
        weightKg: draft.weightKg,
        sex: draft.sex,
        goal: draft.goal,
        activityLevel: draft.activityLevel,
        overrideCalories: draft.overrideCalories,
        overrideProteinG: draft.overrideProteinG,
      }),
    [
      draft.age,
      draft.heightCm,
      draft.weightKg,
      draft.sex,
      draft.goal,
      draft.activityLevel,
      draft.overrideCalories,
      draft.overrideProteinG,
    ],
  );

  function update<K extends keyof ProfileDraft>(
    key: K,
    value: ProfileDraft[K],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
    setSuccess(null);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    if (!draft.healthDataConsent) {
      setError(
        "Please confirm consent to save your NutriMate profile and estimated targets.",
      );
      return;
    }
    if (draft.dailyBudgetPaise > draft.monthlyBudgetPaise) {
      setError("Daily budget cannot be greater than the monthly budget.");
      return;
    }
    setSaving(true);
    try {
      const result = await saveNutriMateProfile({
        age: draft.age,
        heightCm: draft.heightCm,
        weightKg: draft.weightKg,
        sex: draft.sex,
        diet: draft.diet,
        allergies: allergiesText
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
        restrictions: restrictionsText
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
        goal: draft.goal,
        activityLevel: draft.activityLevel,
        messAvailable: draft.messAvailable,
        dailyBudgetPaise: draft.dailyBudgetPaise,
        monthlyBudgetPaise: draft.monthlyBudgetPaise,
        healthDataConsent: draft.healthDataConsent,
        notificationOptIn: draft.notificationOptIn,
        orderHistoryImportOptIn: false,
        photoStorageOptIn: draft.photoStorageOptIn,
        quietHoursStart: draft.quietHoursStart,
        quietHoursEnd: draft.quietHoursEnd,
        dailyNotificationCap: draft.dailyNotificationCap,
        overrideCalories: draft.overrideCalories,
        overrideProteinG: draft.overrideProteinG,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSuccess("Profile and estimated targets saved.");
      await onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">
              {profile ? "Edit profile & targets" : "Create your NutriMate profile"}
            </h2>
            <p className="mt-1 text-sm text-muted">
              Basic details are optional; missing details fall back to a generic
              student estimate.
            </p>
          </div>
          <span className="rounded-pill bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-primary-strong">
            {targets.source === "user_override"
              ? "Manual override"
              : "Estimated"}
          </span>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className={labelClass}>
            <span className={labelTextClass}>Age</span>
            <input
              type="number"
              min={10}
              max={120}
              inputMode="numeric"
              value={draft.age ?? ""}
              onChange={(event) =>
                update("age", nullableNumber(event.target.value))
              }
              placeholder="e.g. 20"
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            <span className={labelTextClass}>Sex for estimate</span>
            <select
              value={draft.sex}
              onChange={(event) => update("sex", event.target.value as Sex)}
              className={inputClass}
            >
              <option value="unspecified">Prefer not to say</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </label>
          <label className={labelClass}>
            <span className={labelTextClass}>Height (cm)</span>
            <input
              type="number"
              min={80}
              max={250}
              step="0.1"
              inputMode="decimal"
              value={draft.heightCm ?? ""}
              onChange={(event) =>
                update("heightCm", nullableNumber(event.target.value))
              }
              placeholder="e.g. 170"
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            <span className={labelTextClass}>Weight (kg)</span>
            <input
              type="number"
              min={25}
              max={350}
              step="0.1"
              inputMode="decimal"
              value={draft.weightKg ?? ""}
              onChange={(event) =>
                update("weightKg", nullableNumber(event.target.value))
              }
              placeholder="e.g. 62"
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            <span className={labelTextClass}>Diet preference</span>
            <select
              value={draft.diet}
              onChange={(event) => update("diet", event.target.value as Diet)}
              className={inputClass}
            >
              <option value="vegetarian">Vegetarian</option>
              <option value="eggetarian">Eggetarian</option>
              <option value="vegan">Vegan</option>
              <option value="non_vegetarian">Non-vegetarian</option>
            </select>
          </label>
          <label className={labelClass}>
            <span className={labelTextClass}>Goal</span>
            <select
              value={draft.goal}
              onChange={(event) => update("goal", event.target.value as Goal)}
              className={inputClass}
            >
              {Object.entries(goalLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            <span className={labelTextClass}>Activity level</span>
            <select
              value={draft.activityLevel}
              onChange={(event) =>
                update("activityLevel", event.target.value as ActivityLevel)
              }
              className={inputClass}
            >
              {Object.entries(activityLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            <span className={labelTextClass}>
              Allergies <span className="text-muted">(comma separated)</span>
            </span>
            <input
              value={allergiesText}
              onChange={(event) => setAllergiesText(event.target.value)}
              placeholder="e.g. peanuts, dairy"
              className={inputClass}
            />
          </label>
          <label className={`${labelClass} sm:col-span-2`}>
            <span className={labelTextClass}>
              Dietary restrictions{" "}
              <span className="text-muted">(comma separated)</span>
            </span>
            <input
              value={restrictionsText}
              onChange={(event) => setRestrictionsText(event.target.value)}
              placeholder="e.g. no beef, Jain"
              className={inputClass}
            />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.messAvailable}
              onChange={(event) =>
                update("messAvailable", event.target.checked)
              }
              className="h-4 w-4"
            />
            Hostel mess / campus canteen available
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.photoStorageOptIn}
              onChange={(event) =>
                update("photoStorageOptIn", event.target.checked)
              }
              className="h-4 w-4"
            />
            Store a photo fingerprint (SHA-256) with photo meal logs
          </label>
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-muted">
          Meal photos are sent to NVIDIA NIM for analysis and are not stored as
          files. Only a hash is kept when you opt in above.
        </p>
      </Card>

      <Card tone="primary" className="p-4 sm:p-5">
        <h3 className="text-sm font-semibold">Estimated daily targets</h3>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ["Calories", targets.calories, "kcal"],
            ["Protein", targets.proteinG, "g"],
            ["Carbs", targets.carbsG, "g"],
            ["Fat", targets.fatG, "g"],
          ].map(([label, value, unit]) => (
            <div key={String(label)} className="rounded-xl bg-surface-raised p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                {label}
              </p>
              <p className="mt-1 text-lg font-semibold">
                {value}
                <span className="ml-1 text-xs font-medium text-muted">
                  {unit}
                </span>
              </p>
            </div>
          ))}
        </div>
        <ul className="mt-3 space-y-1 text-xs leading-relaxed text-muted">
          {targets.notes.map((note, index) => (
            <li key={index}>• {note}</li>
          ))}
        </ul>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className={labelClass}>
            <span className={labelTextClass}>
              Override calories{" "}
              <span className="text-muted">(optional)</span>
            </span>
            <input
              type="number"
              min={800}
              max={6000}
              inputMode="numeric"
              value={draft.overrideCalories ?? ""}
              onChange={(event) =>
                update("overrideCalories", nullableNumber(event.target.value))
              }
              placeholder="Leave blank for estimate"
              className={inputClass}
            />
          </label>
          <label className={labelClass}>
            <span className={labelTextClass}>
              Override protein (g){" "}
              <span className="text-muted">(optional)</span>
            </span>
            <input
              type="number"
              min={20}
              max={400}
              inputMode="numeric"
              value={draft.overrideProteinG ?? ""}
              onChange={(event) =>
                update("overrideProteinG", nullableNumber(event.target.value))
              }
              placeholder="Leave blank for estimate"
              className={inputClass}
            />
          </label>
        </div>
      </Card>

      <Card className="p-4 sm:p-5">
        <h3 className="text-sm font-semibold">Food budget</h3>
        <p className="mt-1 text-xs text-muted">
          Stored in paise internally; enter rupees here. Spending is what you log
          in meals, not bank data.
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className={labelClass}>
            <span className={labelTextClass}>Daily food budget (₹)</span>
            <input
              type="number"
              min={0}
              inputMode="decimal"
              value={paiseToRupeesInput(draft.dailyBudgetPaise)}
              onChange={(event) =>
                update("dailyBudgetPaise", rupeesToPaise(event.target.value))
              }
              className={inputClass}
            />
            <span className="mt-1 block text-[11px] text-muted">
              {formatPaise(draft.dailyBudgetPaise)} per day
            </span>
          </label>
          <label className={labelClass}>
            <span className={labelTextClass}>Monthly food budget (₹)</span>
            <input
              type="number"
              min={0}
              inputMode="decimal"
              value={paiseToRupeesInput(draft.monthlyBudgetPaise)}
              onChange={(event) =>
                update("monthlyBudgetPaise", rupeesToPaise(event.target.value))
              }
              className={inputClass}
            />
            <span className="mt-1 block text-[11px] text-muted">
              {formatPaise(draft.monthlyBudgetPaise)} per month
            </span>
          </label>
        </div>
      </Card>

      <Card className="p-4 sm:p-5">
        <h3 className="text-sm font-semibold">Proactive reminders & privacy</h3>
        <div className="mt-3 space-y-3">
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.notificationOptIn}
              onChange={(event) =>
                update("notificationOptIn", event.target.checked)
              }
              className="mt-0.5 h-4 w-4"
            />
            <span>
              Enable in-app proactive reminders (protein gap, skipped meals,
              budget, low-protein mess meals, weekly habits). No push or email is
              sent. Proactive live-offer notifications are not enabled in this
              version.
            </span>
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={draft.healthDataConsent}
              onChange={(event) =>
                update("healthDataConsent", event.target.checked)
              }
              className="mt-0.5 h-4 w-4"
            />
            <span>
              I consent to storing my profile, food log, and estimates in
              NutriMate for this campus account.
            </span>
          </label>
          <label className="flex items-start gap-2 text-sm text-muted">
            <input type="checkbox" checked={false} disabled className="mt-0.5 h-4 w-4" />
            <span>
              Swiggy order-history import — reserved and not enabled in this
              version. No orders are imported, placed, or booked.
            </span>
          </label>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className={labelClass}>
            <span className={labelTextClass}>Quiet hours start</span>
            <select
              value={draft.quietHoursStart}
              onChange={(event) =>
                update("quietHoursStart", Number(event.target.value))
              }
              className={inputClass}
            >
              {Array.from({ length: 24 }, (_, hour) => (
                <option key={hour} value={hour}>
                  {String(hour).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            <span className={labelTextClass}>Quiet hours end</span>
            <select
              value={draft.quietHoursEnd}
              onChange={(event) =>
                update("quietHoursEnd", Number(event.target.value))
              }
              className={inputClass}
            >
              {Array.from({ length: 24 }, (_, hour) => (
                <option key={hour} value={hour}>
                  {String(hour).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            <span className={labelTextClass}>Daily notification cap</span>
            <input
              type="number"
              min={0}
              max={20}
              inputMode="numeric"
              value={draft.dailyNotificationCap}
              onChange={(event) =>
                update(
                  "dailyNotificationCap",
                  Math.max(0, Math.min(20, Number(event.target.value) || 0)),
                )
              }
              className={inputClass}
            />
          </label>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          Quiet hours use India Standard Time (IST) and wrap overnight. The
          daily cap limits new in-app notifications per IST day.
        </p>
      </Card>

      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      {success ? (
        <p role="status" className="text-sm font-medium text-mint">
          {success}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save profile & targets"}
        </Button>
        <span className="text-xs text-muted">
          Nothing is saved until you press save.
        </span>
      </div>
    </form>
  );
}
