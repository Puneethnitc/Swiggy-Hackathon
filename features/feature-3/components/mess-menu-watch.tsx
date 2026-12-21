"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { compressImageFile } from "@/features/feature-3/lib/image";

const STORAGE_KEY = "nutri:weekly-mess-menu:v1";

const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

type DayName = (typeof DAYS)[number];

interface WeeklyMessState {
  menuImageDataUrl: string | null;
  uploadedAt: string | null;
  dislikesByDay: Record<DayName, string>;
}

const EMPTY_DISLIKES: Record<DayName, string> = {
  Monday: "",
  Tuesday: "",
  Wednesday: "",
  Thursday: "",
  Friday: "",
  Saturday: "",
  Sunday: "",
};

function getTodayName(): DayName {
  const jsDay = new Date().getDay(); // 0 = Sun, 1 = Mon, ...
  return jsDay === 0 ? "Sunday" : DAYS[jsDay - 1];
}

function loadSaved(): WeeklyMessState {
  if (typeof window === "undefined") {
    return {
      menuImageDataUrl: null,
      uploadedAt: null,
      dislikesByDay: { ...EMPTY_DISLIKES },
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        menuImageDataUrl: null,
        uploadedAt: null,
        dislikesByDay: { ...EMPTY_DISLIKES },
      };
    }
    const parsed = JSON.parse(raw) as Partial<WeeklyMessState>;
    return {
      menuImageDataUrl:
        typeof parsed.menuImageDataUrl === "string"
          ? parsed.menuImageDataUrl
          : null,
      uploadedAt:
        typeof parsed.uploadedAt === "string" ? parsed.uploadedAt : null,
      dislikesByDay: {
        ...EMPTY_DISLIKES,
        ...(parsed.dislikesByDay ?? {}),
      },
    };
  } catch {
    return {
      menuImageDataUrl: null,
      uploadedAt: null,
      dislikesByDay: { ...EMPTY_DISLIKES },
    };
  }
}

function persistState(state: WeeklyMessState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsers.
  }
}

function parseDislikes(raw: string): string[] {
  return raw
    .split(/[,;\n]+/)
    .map((item) => item.trim())
    .filter((item) => item.length >= 2);
}

export function MessMenuWatch() {
  const todayName = useMemo(() => getTodayName(), []);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [menuImageDataUrl, setMenuImageDataUrl] = useState<string | null>(null);
  const [uploadedAt, setUploadedAt] = useState<string | null>(null);
  const [dislikesByDay, setDislikesByDay] =
    useState<Record<DayName, string>>(EMPTY_DISLIKES);
  const [selectedDay, setSelectedDay] = useState<DayName>(todayName);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    const saved = loadSaved();
    setMenuImageDataUrl(saved.menuImageDataUrl);
    setUploadedAt(saved.uploadedAt);
    setDislikesByDay(saved.dislikesByDay);
  }, []);

  async function handleFileChange(file: File | null) {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const dataUrl = await compressImageFile(file);
      const timestamp = new Date().toISOString();
      setMenuImageDataUrl(dataUrl);
      setUploadedAt(timestamp);
      persistState({
        menuImageDataUrl: dataUrl,
        uploadedAt: timestamp,
        dislikesByDay,
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 1800);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load that menu photo.",
      );
    } finally {
      setUploading(false);
    }
  }

  function handleSaveDislikes() {
    persistState({ menuImageDataUrl, uploadedAt, dislikesByDay });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  }

  function handleRemovePhoto() {
    setMenuImageDataUrl(null);
    setUploadedAt(null);
    persistState({
      menuImageDataUrl: null,
      uploadedAt: null,
      dislikesByDay,
    });
  }

  const todayDislikes = useMemo(
    () => parseDislikes(dislikesByDay[todayName]),
    [dislikesByDay, todayName],
  );

  const prompt =
    todayDislikes.length > 0
      ? `Today is ${todayName} and I don't like ${todayDislikes.join(", ")} on the mess menu. Do NOT suggest ${todayDislikes.join(" or ")}. Suggest other Swiggy options that fit my remaining daily budget and protein goal.`
      : `Suggest Swiggy options for ${todayName} that fit my remaining daily budget and protein goal.`;

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-ink">Weekly mess menu</h2>
          <p className="mt-0.5 text-xs text-muted">
            Upload your weekly mess menu photo once and mark what you dislike on
            each day. Nutri won&apos;t suggest those items.
          </p>
        </div>
        {savedNotice ? (
          <span className="rounded-pill bg-mint-soft px-2.5 py-1 text-xs font-semibold text-mint">
            Saved
          </span>
        ) : null}
      </div>

      {/* Automatic alert for today's disliked items */}
      {todayDislikes.length > 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-primary/25 bg-primary-soft p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-primary-strong">
              Today ({todayName}): avoiding {todayDislikes.join(", ")}
            </p>
            <p className="text-xs text-muted">
              Nutri will skip {todayDislikes.join(", ")} and suggest other
              Swiggy options for your budget and protein goal.
            </p>
          </div>
          <Link
            href={`/nutri/assistant?prompt=${encodeURIComponent(prompt)}`}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-pill bg-primary px-4 text-xs font-bold text-white transition-colors hover:bg-primary-strong"
          >
            Find Swiggy alternatives
          </Link>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        {/* One-time weekly menu photo */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink">
              Weekly menu photo
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) =>
                void handleFileChange(event.target.files?.[0] ?? null)
              }
            />
            {menuImageDataUrl ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  Change photo
                </button>
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="text-xs font-medium text-muted hover:text-ink"
                >
                  Remove
                </button>
              </div>
            ) : null}
          </div>

          {menuImageDataUrl ? (
            <div className="overflow-hidden rounded-2xl border border-border bg-surface">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={menuImageDataUrl}
                alt="Uploaded weekly mess menu"
                className="max-h-56 w-full object-contain"
              />
            </div>
          ) : (
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-36 w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border bg-surface px-4 py-6 text-center transition-colors hover:border-primary/50"
            >
              <span className="text-sm font-semibold text-ink">
                {uploading ? "Uploading menu..." : "Upload weekly mess menu photo"}
              </span>
              <span className="text-xs text-muted">
                One-time upload. Replace it anytime your mess menu changes.
              </span>
            </button>
          )}
          {error ? <p className="text-xs text-danger">{error}</p> : null}
        </div>

        {/* Per-day dislikes selector */}
        <div className="space-y-2.5">
          <span className="block text-xs font-semibold text-ink">
            What you don&apos;t like on each day
          </span>
          <div className="flex flex-wrap gap-1.5">
            {DAYS.map((day) => {
              const active = day === selectedDay;
              const hasDislike = parseDislikes(dislikesByDay[day]).length > 0;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`rounded-pill px-3 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-primary text-white"
                      : hasDislike
                        ? "bg-primary-soft text-primary-strong"
                        : "bg-surface text-muted hover:text-ink"
                  }`}
                >
                  {day.slice(0, 3)}
                  {day === todayName ? " · Today" : ""}
                </button>
              );
            })}
          </div>

          <label className="block space-y-1 text-xs font-medium text-muted">
            Avoid on {selectedDay} (comma-separated)
            <input
              type="text"
              value={dislikesByDay[selectedDay]}
              onChange={(event) =>
                setDislikesByDay((current) => ({
                  ...current,
                  [selectedDay]: event.target.value,
                }))
              }
              placeholder="e.g. soya, brinjal"
              className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm font-normal text-ink outline-none focus:border-primary"
            />
          </label>

          <div className="flex justify-end pt-1">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleSaveDislikes}
            >
              Save preferences
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
