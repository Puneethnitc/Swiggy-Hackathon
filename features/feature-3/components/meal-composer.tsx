"use client";

import { useState } from "react";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { compressImageFile } from "@/features/feature-3/lib/image";
import { nutritionSourceLabel } from "@/features/feature-3/lib/nutrition";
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
  "min-h-10 w-full min-w-0 rounded-xl border border-border bg-surface-raised px-2.5 text-sm outline-none focus:border-primary";
const smallInputClass =
  "min-h-9 w-full min-w-0 rounded-lg border border-border bg-surface-raised px-2 text-xs outline-none focus:border-primary";

function rupeesToPaise(value: string): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return 0;
  return Math.round(parsed * 100);
}

function qualityLabel(quality: EstimationQuality): string {
  if (quality === "high") return "High confidence";
  if (quality === "medium") return "Medium confidence";
  return "Low confidence — review";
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

  async function handleTextParse() {
    setError(null);
    setSuccess(null);
    if (text.trim().length < 2) {
      setError("Describe what you ate in at least a couple of words.");
      return;
    }
    setParsing(true);
    try {
      const result = await parseTextMeal({ text });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPreview(result.data);
      setLowConfidenceReviewed(false);
      setSpendRupees("0");
      setSuccess("Preview ready. Edit anything before saving.");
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
      setSuccess(
        result.data.lowConfidence
          ? "Photo preview ready with low confidence. Confirm or correct every item before saving."
          : "Photo preview ready. Edit anything before saving.",
      );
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

  function updateItem(index: number, patch: Partial<MealItem>, markUserEdited = false) {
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
      setError(
        "This preview is low confidence. Review and confirm it before saving.",
      );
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

  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Log a meal</h2>
            <p className="mt-1 text-sm text-muted">
              Use NVIDIA NIM to parse text or a photo, then review and edit the
              preview. Nothing is saved until you press save.
            </p>
          </div>
          <span className="rounded-pill bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-primary-strong">
            Explicit save
          </span>
        </div>

        <div
          className="mt-4 inline-flex rounded-pill border border-border bg-surface p-1"
          role="tablist"
          aria-label="Meal logging method"
        >
          {(
            [
              ["text", "Describe"],
              ["photo", "Photo"],
              ["manual", "Manual"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={mode === key}
              onClick={() => resetPreview(key)}
              className={`rounded-pill px-3 py-1.5 text-sm font-semibold ${
                mode === key
                  ? "bg-primary text-white"
                  : "text-muted hover:text-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {mode === "text" ? (
          <div className="mt-3 space-y-2">
            <label className="block text-sm">
              <span className="mb-1 block font-medium">What did you eat?</span>
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                rows={3}
                maxLength={1000}
                placeholder="e.g. 2 idlis, 1 bowl sambar and a glass of milk"
                className="w-full min-w-0 rounded-xl border border-border bg-surface-raised p-3 text-sm outline-none focus:border-primary"
              />
            </label>
            <Button
              onClick={handleTextParse}
              disabled={parsing || text.trim().length < 2}
            >
              {parsing ? "Reading your meal…" : "Preview meal"}
            </Button>
          </div>
        ) : null}

        {mode === "photo" ? (
          <div className="mt-3 space-y-2">
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Meal photo</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) =>
                  void handlePhotoParse(event.target.files?.[0] ?? null)
                }
                disabled={parsing}
                className="block w-full min-w-0 rounded-xl border border-border bg-surface-raised p-2 text-xs file:mr-3 file:rounded-pill file:border-0 file:bg-primary file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white"
              />
            </label>
            <p className="text-[11px] leading-relaxed text-muted">
              Photos are compressed in your browser and sent only to NVIDIA NIM
              for analysis. Low-confidence results require confirmation and
              correction before saving.
            </p>
          </div>
        ) : null}

        {mode === "manual" ? (
          <div className="mt-3">
            <Button onClick={handleManualStart} disabled={parsing}>
              {parsing ? "Preparing…" : "Enter meal manually"}
            </Button>
          </div>
        ) : null}

        {parsing ? (
          <p role="status" className="mt-3 text-sm text-muted">
            Calling live NVIDIA NIM — no mock estimate is substituted if it
            fails.
          </p>
        ) : null}
      </Card>

      {preview ? (
        <Card className="p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold">Editable preview</h3>
              <p className="mt-1 text-xs text-muted">
                Source:{" "}
                {preview.source === "photo"
                  ? "Photo"
                  : preview.source === "text"
                    ? "Text"
                    : "Manual"}{" "}
                · {quality ? qualityLabel(quality) : ""}
              </p>
            </div>
            {quality ? (
              <span
                className={`rounded-pill px-2.5 py-1 text-[11px] font-semibold ${
                  quality === "low"
                    ? "bg-warning/15 text-warning"
                    : quality === "high"
                      ? "bg-mint-soft text-mint"
                      : "bg-primary-soft text-primary-strong"
                }`}
              >
                {qualityLabel(quality)}
              </span>
            ) : null}
          </div>

          {preview.lowConfidence ? (
            <div className="mt-3 rounded-xl border border-warning/30 bg-warning/10 p-3 text-sm">
              <p className="font-semibold">Low-confidence estimate</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                NIM was not confident about this meal. Edit the items below, then
                explicitly confirm before saving.
              </p>
              <label className="mt-2 flex items-start gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={lowConfidenceReviewed}
                  onChange={(event) =>
                    setLowConfidenceReviewed(event.target.checked)
                  }
                  className="mt-0.5 h-4 w-4"
                />
                I reviewed and corrected these items.
              </label>
            </div>
          ) : null}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Meal slot</span>
              <select
                value={preview.mealSlot}
                onChange={(event) =>
                  updatePreview({ mealSlot: event.target.value as MealSlot })
                }
                className={inputClass}
              >
                {(
                  ["breakfast", "lunch", "dinner", "snack", "other"] as MealSlot[]
                ).map((slot) => (
                  <option key={slot} value={slot}>
                    {slot[0].toUpperCase() + slot.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">When</span>
              <input
                type="datetime-local"
                value={consumedAtLocal}
                onChange={(event) => setConsumedAtLocal(event.target.value)}
                className={inputClass}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-medium">Total spent (₹)</span>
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
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input
                type="checkbox"
                checked={isMessMeal}
                onChange={(event) => setIsMessMeal(event.target.checked)}
                className="h-4 w-4"
              />
              Mess / hostel meal
            </label>
          </div>

          {preview.notes ? (
            <p className="mt-3 rounded-xl bg-surface p-3 text-xs leading-relaxed text-muted">
              {preview.notes}
            </p>
          ) : null}

          <div className="mt-4 space-y-3">
            {preview.items.map((item, index) => (
              <div
                key={index}
                className="rounded-card border border-border bg-surface p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-muted">
                    Item {index + 1} ·{" "}
                    {nutritionSourceLabel(item.nutritionSource)}
                    {item.confidence !== null
                      ? ` · confidence ${Math.round(item.confidence * 100)}%`
                      : ""}
                  </p>
                  {preview.items.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => removeItem(index)}
                      className="text-xs font-semibold text-danger"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <label className="block text-xs">
                    <span className="mb-1 block font-medium">Name</span>
                    <input
                      value={item.name}
                      onChange={(event) =>
                        updateItem(index, { name: event.target.value })
                      }
                      className={smallInputClass}
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1 block font-medium">Portion text</span>
                    <input
                      value={item.quantityText}
                      onChange={(event) =>
                        updateItem(index, { quantityText: event.target.value })
                      }
                      className={smallInputClass}
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1 block font-medium">Quantity</span>
                    <input
                      type="number"
                      min={0.1}
                      step="0.1"
                      value={item.quantity}
                      onChange={(event) =>
                        updateItem(index, {
                          quantity: Math.max(
                            0.1,
                            Number(event.target.value) || 0.1,
                          ),
                        })
                      }
                      className={smallInputClass}
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="mb-1 block font-medium">Unit</span>
                    <input
                      value={item.unit}
                      onChange={(event) =>
                        updateItem(index, { unit: event.target.value })
                      }
                      className={smallInputClass}
                    />
                  </label>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(
                    [
                      ["calories", "Calories", item.calories, "kcal"],
                      ["proteinG", "Protein", item.proteinG, "g"],
                      ["carbsG", "Carbs", item.carbsG, "g"],
                      ["fatG", "Fat", item.fatG, "g"],
                    ] as const
                  ).map(([key, label, value, unit]) => (
                    <label key={key} className="block text-xs">
                      <span className="mb-1 block font-medium">
                        {label} ({unit})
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

          <div className="mt-3 flex flex-wrap gap-2">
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
              Discard preview
            </Button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving…" : "Save meal"}
            </Button>
            <span className="text-xs text-muted">
              Totals are calculated from the edited items.
            </span>
          </div>
        </Card>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="rounded-xl border border-danger/20 bg-danger/5 p-3 text-sm font-medium text-danger"
        >
          {error}
        </p>
      ) : null}
      {success ? (
        <p
          role="status"
          className="rounded-xl border border-mint/20 bg-mint-soft p-3 text-sm font-medium text-mint"
        >
          {success}
        </p>
      ) : null}
    </div>
  );
}
