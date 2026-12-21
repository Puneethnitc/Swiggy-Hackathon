"use client";

import { useState } from "react";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { NutriBot } from "@/shared/ui/nutri-bot";
import { compressImageFile } from "@/features/feature-3/lib/image";
import type {
  EstimationQuality,
  MealItem,
  MealPreview,
  MealSlot,
  MealSource,
} from "@/features/feature-3/lib/types";
import {
  parsePhotoMeal,
  parseTextMeal,
  saveMeal,
  startManualMeal,
} from "@/features/feature-3/server/actions";

const inputClass =
  "min-h-10 w-full min-w-0 rounded-xl border border-border bg-surface-raised px-3 text-sm outline-none focus:border-primary";
const smallInputClass =
  "min-h-9 w-full min-w-0 rounded-lg border border-border bg-surface-raised px-2.5 text-xs outline-none focus:border-primary";

const EXAMPLE_MEALS = [
  "2 idlis, 1 bowl sambar & filter coffee",
  "Chicken biryani & raita",
  "Paneer roll & masala chai",
  "2 boiled eggs, toast & banana",
] as const;

const MEAL_SLOTS: MealSlot[] = [
  "breakfast",
  "lunch",
  "dinner",
  "snack",
  "other",
];

function rupeesToPaise(value: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

function qualityLabel(quality: EstimationQuality): string {
  if (quality === "high") return "High confidence";
  if (quality === "medium") return "Estimated";
  return "Please review";
}

function qualityFromPreview(preview: MealPreview): EstimationQuality {
  const low = preview.items.some(
    (item) => item.confidence !== null && item.confidence < 0.6,
  );
  if (preview.lowConfidence || low) return "low";
  const referenceOnly = preview.items.every(
    (item) =>
      item.nutritionSource === "reference_estimate" ||
      item.nutritionSource === "user_entered",
  );
  return referenceOnly ? "high" : "medium";
}

function localDateTimeValue(date: Date): string {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function TextIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M17 6.1H3" />
      <path d="M21 12.1H3" />
      <path d="M15.1 18H3" />
    </svg>
  );
}

function CameraIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
      <circle cx="12" cy="13" r="3" />
    </svg>
  );
}

function EditIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

export function MealComposer({
  onSaved,
}: {
  onSaved: () => Promise<void> | void;
}) {
  const [mode, setMode] = useState<"text" | "photo" | "manual">("text");
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<MealPreview | null>(null);
  const [consumedAtLocal, setConsumedAtLocal] = useState(() =>
    localDateTimeValue(new Date()),
  );
  const [spendRupees, setSpendRupees] = useState("0");
  const [isMessMeal, setIsMessMeal] = useState(false);
  const [lowConfidenceReviewed, setLowConfidenceReviewed] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function resetPreview(nextMode: "text" | "photo" | "manual") {
    setMode(nextMode);
    setPreview(null);
    setError(null);
    setSuccess(null);
    setLowConfidenceReviewed(false);
  }

  async function handleTextParse(inputText = text) {
    setError(null);
    setSuccess(null);
    if (inputText.trim().length < 2) {
      setError("Describe what you ate in at least a couple of words.");
      return;
    }
    setParsing(true);
    try {
      const result = await parseTextMeal({ text: inputText });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPreview(result.data);
      setLowConfidenceReviewed(false);
      setSpendRupees("0");
    } finally {
      setParsing(false);
    }
  }

  async function handlePhotoParse(file: File | null) {
    setError(null);
    setSuccess(null);
    if (!file) return;
    setParsing(true);
    try {
      const dataUrl = await compressImageFile(file);
      const result = await parsePhotoMeal({ imageDataUrl: dataUrl });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPreview(result.data);
      setLowConfidenceReviewed(false);
      setSpendRupees("0");
    } catch (photoError) {
      setError(
        photoError instanceof Error
          ? photoError.message
          : "Could not process that photo.",
      );
    } finally {
      setParsing(false);
    }
  }

  async function handleManualStart() {
    setError(null);
    setSuccess(null);
    setParsing(true);
    try {
      const result = await startManualMeal();
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPreview(result.data);
      setLowConfidenceReviewed(false);
      setSpendRupees("0");
    } finally {
      setParsing(false);
    }
  }

  function updatePreview(patch: Partial<MealPreview>) {
    setPreview((current) => (current ? { ...current, ...patch } : current));
    setSuccess(null);
  }

  function updateItem(
    index: number,
    patch: Partial<MealItem>,
    markUserEdited = false,
  ) {
    setPreview((current) => {
      if (!current) return current;
      const items = current.items.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              ...patch,
              ...(markUserEdited
                ? { nutritionSource: "user_entered" as const, confidence: 1 }
                : {}),
            }
          : item,
      );
      return { ...current, items };
    });
    setSuccess(null);
  }

  function addItem() {
    setPreview((current) => {
      if (!current) return current;
      return {
        ...current,
        items: [
          ...current.items,
          {
            name: "",
            quantityText: "1 serving",
            quantity: 1,
            unit: "serving",
            calories: 0,
            proteinG: 0,
            carbsG: 0,
            fatG: 0,
            compositionKey: null,
            nutritionSource: "user_entered",
            confidence: 1,
            pricePaise: 0,
          },
        ],
      };
    });
  }

  function removeItem(index: number) {
    setPreview((current) => {
      if (!current) return current;
      return {
        ...current,
        items: current.items.filter((_, itemIndex) => itemIndex !== index),
      };
    });
  }

  async function handleSave() {
    setError(null);
    setSuccess(null);
    if (!preview) return;
    if (preview.items.length === 0) {
      setError("Add at least one food item before saving.");
      return;
    }
    if (preview.items.some((item) => item.name.trim().length === 0)) {
      setError("Every item needs a name.");
      return;
    }
    if (preview.lowConfidence && !lowConfidenceReviewed) {
      setError("Please review and check the confirmation box before saving.");
      return;
    }
    setSaving(true);
    try {
      const consumedDate = new Date(consumedAtLocal);
      const consumedAt = Number.isNaN(consumedDate.getTime())
        ? new Date().toISOString()
        : consumedDate.toISOString();
      const source: MealSource = preview.source;
      const result = await saveMeal({
        consumedAt,
        mealSlot: preview.mealSlot,
        source,
        inputText: preview.inputText,
        imageSha256: preview.imageSha256,
        isMessMeal,
        spendPaise: rupeesToPaise(spendRupees),
        items: preview.items.map((item) => ({
          name: item.name.trim(),
          quantityText: item.quantityText.trim() || "1 serving",
          quantity: item.quantity > 0 ? item.quantity : 1,
          unit: item.unit.trim() || "serving",
          calories: Math.max(0, item.calories),
          proteinG: Math.max(0, item.proteinG),
          carbsG: Math.max(0, item.carbsG),
          fatG: Math.max(0, item.fatG),
          compositionKey: item.compositionKey,
          nutritionSource: item.nutritionSource,
          confidence: item.confidence,
          pricePaise: item.pricePaise,
        })),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSuccess("Meal saved to your diary.");
      setPreview(null);
      setText("");
      setSpendRupees("0");
      setIsMessMeal(false);
      setLowConfidenceReviewed(false);
      await onSaved();
    } finally {
      setSaving(false);
    }
  }

  const quality = preview ? qualityFromPreview(preview) : null;
  const totals = preview
    ? preview.items.reduce(
        (acc, item) => ({
          calories: acc.calories + Math.max(0, item.calories),
          proteinG: acc.proteinG + Math.max(0, item.proteinG),
          carbsG: acc.carbsG + Math.max(0, item.carbsG),
          fatG: acc.fatG + Math.max(0, item.fatG),
        }),
        { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 },
      )
    : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3.5">
        <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-soft">
          <NutriBot className="size-10" withFood />
        </div>
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-ink">
            Log a meal
          </h1>
          <p className="text-sm text-muted">
            Type what you ate, snap a photo, or enter numbers yourself.
          </p>
        </div>
      </div>

      {/* Method selector cards */}
      <div
        role="tablist"
        aria-label="Meal logging method"
        className="grid gap-2.5 sm:grid-cols-3"
      >
        {(
          [
            {
              key: "text",
              label: "Describe it",
              hint: "Type your meal in plain words",
              Icon: TextIcon,
            },
            {
              key: "photo",
              label: "Snap a photo",
              hint: "Upload a picture of your plate",
              Icon: CameraIcon,
            },
            {
              key: "manual",
              label: "Enter manually",
              hint: "Add exact macros yourself",
              Icon: EditIcon,
            },
          ] as const
        ).map(({ key, label, hint, Icon }) => {
          const active = mode === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => resetPreview(key)}
              className={cn(
                "flex items-start gap-3 rounded-2xl border p-4 text-left transition-colors",
                active
                  ? "border-primary bg-primary-soft/60 ring-1 ring-primary/20"
                  : "border-border bg-surface-raised hover:border-primary/40",
              )}
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-xl",
                  active
                    ? "bg-primary text-white"
                    : "bg-surface text-muted",
                )}
              >
                <Icon className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-ink">
                  {label}
                </span>
                <span className="mt-0.5 block text-xs text-muted">{hint}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Active input panel */}
      <Card className="p-5">
        {mode === "text" ? (
          <div className="space-y-4">
            <label className="block text-sm">
              <span className="mb-1.5 block font-bold text-ink">
                What did you eat?
              </span>
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void handleTextParse();
                  }
                }}
                rows={3}
                maxLength={1000}
                placeholder="e.g. 2 idlis, 1 bowl sambar and filter coffee"
                className="w-full min-w-0 rounded-2xl border border-border bg-surface p-3.5 text-sm outline-none focus:border-primary focus:bg-surface-raised"
              />
            </label>

            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_MEALS.map((example) => (
                <button
                  key={example}
                  type="button"
                  disabled={parsing}
                  onClick={() => {
                    setText(example);
                    void handleTextParse(example);
                  }}
                  className="rounded-pill border border-border bg-surface px-3 py-1 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink disabled:opacity-60"
                >
                  {example}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Button
                onClick={() => void handleTextParse()}
                disabled={parsing || text.trim().length < 2}
              >
                {parsing ? "Estimating…" : "Preview nutrition"}
              </Button>
              <span className="text-xs text-muted">
                You can edit every item before saving.
              </span>
            </div>
          </div>
        ) : null}

        {mode === "photo" ? (
          <div className="space-y-3">
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-surface px-6 py-10 text-center transition-colors hover:border-primary/50 hover:bg-primary-soft/30">
              <span className="grid size-12 place-items-center rounded-2xl bg-primary-soft text-primary">
                <CameraIcon className="size-6" />
              </span>
              <span className="mt-3 text-sm font-bold text-ink">
                {parsing ? "Analyzing your photo…" : "Choose a meal photo"}
              </span>
              <span className="mt-1 text-xs text-muted">
                JPEG, PNG, or WebP · compressed on your device
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) =>
                  void handlePhotoParse(event.target.files?.[0] ?? null)
                }
                disabled={parsing}
                className="sr-only"
              />
            </label>
          </div>
        ) : null}

        {mode === "manual" ? (
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-bold text-ink">
                Enter your meal directly
              </p>
              <p className="mt-0.5 text-xs text-muted">
                Great for packaged snacks or meals with nutrition labels.
              </p>
            </div>
            <Button onClick={handleManualStart} disabled={parsing}>
              {parsing ? "Preparing…" : "Start blank entry"}
            </Button>
          </div>
        ) : null}

        {parsing ? (
          <div role="status" className="mt-4 flex items-center gap-2.5 text-sm text-muted">
            <NutriBot className="size-8 animate-pulse" withFood={false} interactive={false} />
            <span>Reading your meal &amp; estimating nutrition…</span>
          </div>
        ) : null}
      </Card>

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm font-medium text-danger"
        >
          {error}
        </p>
      ) : null}
      {success ? (
        <p
          role="status"
          className="rounded-xl border border-mint/25 bg-mint-soft px-4 py-3 text-sm font-medium text-mint"
        >
          {success}
        </p>
      ) : null}

      {/* Editable preview card */}
      {preview && totals ? (
        <Card className="space-y-5 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-extrabold text-ink">
                  Review &amp; save
                </h2>
                {quality ? (
                  <span
                    className={cn(
                      "rounded-pill px-2.5 py-0.5 text-[11px] font-bold",
                      quality === "low"
                        ? "bg-warning/15 text-warning"
                        : quality === "high"
                          ? "bg-mint-soft text-mint"
                          : "bg-primary-soft text-primary-strong",
                    )}
                  >
                    {qualityLabel(quality)}
                  </span>
                ) : null}
              </div>
              <p className="mt-0.5 text-xs text-muted">
                Adjust portions, calories, or cost before saving to your diary.
              </p>
            </div>

            {/* Live total pills */}
            <div className="flex flex-wrap gap-1.5 text-xs font-bold">
              <span className="rounded-pill bg-surface px-3 py-1 text-ink ring-1 ring-border">
                {Math.round(totals.calories)} kcal
              </span>
              <span className="rounded-pill bg-mint-soft px-3 py-1 text-mint">
                {Math.round(totals.proteinG * 10) / 10}g P
              </span>
              <span className="rounded-pill bg-primary-soft px-3 py-1 text-primary-strong">
                {Math.round(totals.carbsG * 10) / 10}g C
              </span>
              <span className="rounded-pill bg-warning/10 px-3 py-1 text-warning">
                {Math.round(totals.fatG * 10) / 10}g F
              </span>
            </div>
          </div>

          {preview.lowConfidence ? (
            <div className="rounded-2xl border border-warning/30 bg-warning/10 p-3.5 text-sm">
              <p className="font-bold text-ink">Double-check these estimates</p>
              <label className="mt-2 flex items-center gap-2 text-xs font-medium text-ink">
                <input
                  type="checkbox"
                  checked={lowConfidenceReviewed}
                  onChange={(event) =>
                    setLowConfidenceReviewed(event.target.checked)
                  }
                  className="size-4 accent-primary"
                />
                I&apos;ve reviewed and adjusted anything that looked off.
              </label>
            </div>
          ) : null}

          {/* Meal slot pills */}
          <div className="space-y-1.5">
            <span className="block text-xs font-bold text-muted">
              Meal slot
            </span>
            <div className="flex flex-wrap gap-1.5">
              {MEAL_SLOTS.map((slot) => {
                const selected = preview.mealSlot === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => updatePreview({ mealSlot: slot })}
                    className={cn(
                      "rounded-pill px-3.5 py-1.5 text-xs font-semibold transition-colors",
                      selected
                        ? "bg-primary text-white"
                        : "border border-border bg-surface text-muted hover:border-primary/40 hover:text-ink",
                    )}
                  >
                    {slot[0].toUpperCase() + slot.slice(1)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs">
              <span className="mb-1 block font-bold text-muted">When</span>
              <input
                type="datetime-local"
                value={consumedAtLocal}
                onChange={(event) => setConsumedAtLocal(event.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block text-xs">
              <span className="mb-1 block font-bold text-muted">
                Amount spent (₹)
              </span>
              <input
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                value={spendRupees}
                onChange={(event) => setSpendRupees(event.target.value)}
                className={inputClass}
              />
            </label>
            <label className="flex items-end gap-2 pb-2.5 text-xs font-semibold text-ink">
              <input
                type="checkbox"
                checked={isMessMeal}
                onChange={(event) => setIsMessMeal(event.target.checked)}
                className="size-4 accent-primary"
              />
              Mess / hostel meal
            </label>
          </div>

          <div className="space-y-3">
            {preview.items.map((item, index) => (
              <div
                key={index}
                className="space-y-2.5 rounded-2xl border border-border bg-surface p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-muted">
                    Item {index + 1}
                  </span>
                  {preview.items.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => removeItem(index)}
                      className="text-xs font-semibold text-danger hover:underline"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>

                <div className="grid gap-2 sm:grid-cols-3">
                  <label className="block text-xs sm:col-span-2">
                    <span className="mb-1 block font-medium text-muted">
                      Food name
                    </span>
                    <input
                      value={item.name}
                      onChange={(event) =>
                        updateItem(index, { name: event.target.value })
                      }
                      placeholder="e.g. Idli"
                      className={smallInputClass}
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1 block font-medium text-muted">
                      Portion
                    </span>
                    <input
                      value={item.quantityText}
                      onChange={(event) =>
                        updateItem(index, { quantityText: event.target.value })
                      }
                      placeholder="e.g. 2 pieces"
                      className={smallInputClass}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      ["calories", "Calories (kcal)", item.calories],
                      ["proteinG", "Protein (g)", item.proteinG],
                      ["carbsG", "Carbs (g)", item.carbsG],
                      ["fatG", "Fat (g)", item.fatG],
                    ] as const
                  ).map(([key, label, value]) => (
                    <label key={key} className="block text-xs">
                      <span className="mb-1 block font-medium text-muted">
                        {label}
                      </span>
                      <input
                        type="number"
                        min={0}
                        step="0.1"
                        value={value}
                        onChange={(event) =>
                          updateItem(
                            index,
                            {
                              [key]: Math.max(
                                0,
                                Number(event.target.value) || 0,
                              ),
                            } as Partial<MealItem>,
                            true,
                          )
                        }
                        className={smallInputClass}
                      />
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={addItem}>
                + Add item
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setPreview(null);
                  setLowConfidenceReviewed(false);
                }}
              >
                Discard
              </Button>
            </div>

            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving…" : "Save to diary"}
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
