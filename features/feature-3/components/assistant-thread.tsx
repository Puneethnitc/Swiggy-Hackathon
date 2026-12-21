"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatPaise } from "@/shared/lib/money";
import { Card } from "@/shared/ui/primitives/card";
import { NutriBot } from "@/shared/ui/nutri-bot";
import { formatIstTime } from "@/features/feature-3/lib/dates";
import { compressImageFile } from "@/features/feature-3/lib/image";
import type {
  AssistantMessage,
  RecommendationCard,
  SwiggyConnectionState,
  TodaySummary,
  Vertical,
} from "@/features/feature-3/lib/types";
import {
  parsePhotoMeal,
  sendAssistantMessage,
} from "@/features/feature-3/server/actions";
import { ConnectSwiggy } from "@/features/feature-3/components/connect-swiggy";
import {
  BarChartIcon,
  SparklesIcon,
  UtensilsIcon,
} from "@/features/feature-3/components/nutri-icons";
import { RecommendationCardView } from "@/features/feature-3/components/recommendation-card";

const QUICK_PROMPTS = [
  { label: "What should I eat for dinner?", Icon: UtensilsIcon },
  { label: "Healthy snacks under ₹150", Icon: SparklesIcon },
  { label: "Suggest a place to eat out", Icon: UtensilsIcon },
  { label: "How am I doing today?", Icon: BarChartIcon },
] as const;

function verticalTitle(vertical: Vertical): string {
  if (vertical === "food") return "Food delivery options";
  if (vertical === "instamart") return "Instamart options";
  return "Dineout restaurants";
}

function SendIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="m5 12 14-7-4 14-3-5-7-2Z" />
    </svg>
  );
}

export function AssistantThread({
  messages,
  swiggy,
  today,
  hasProfile,
  onThreadUpdated,
  onDiaryUpdated,
}: {
  messages: AssistantMessage[];
  swiggy: SwiggyConnectionState;
  today: TodaySummary | null;
  hasProfile: boolean;
  onThreadUpdated: (messages: AssistantMessage[]) => void;
  onDiaryUpdated: () => Promise<void> | void;
}) {
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [pendingText, setPendingText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [analyzingPhoto, setAnalyzingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const hasScrolledOnce = useRef(false);

  useEffect(() => {
    if (messages.length === 0 && !pendingText) return;
    if (!hasScrolledOnce.current) {
      hasScrolledOnce.current = true;
      return;
    }
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages.length, pendingText]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || pending) return;
    setError(null);
    setPending(true);
    setPendingText(trimmed);
    setInput("");
    try {
      const result = await sendAssistantMessage({ message: trimmed });
      if (!result.ok) {
        setError(result.error);
        setInput(trimmed);
        return;
      }
      onThreadUpdated(result.data.messages);
      await onDiaryUpdated();
    } catch {
      setError("Could not reach Nutri. Check your connection and try again.");
      setInput(trimmed);
    } finally {
      setPending(false);
      setPendingText(null);
    }
  }

  async function handlePhotoUpload(file: File | null) {
    if (!file || pending || analyzingPhoto) return;
    setError(null);
    setAnalyzingPhoto(true);
    try {
      const dataUrl = await compressImageFile(file);
      const parsed = await parsePhotoMeal({
        imageDataUrl: dataUrl,
        note: input.trim() || undefined,
      });
      if (!parsed.ok) {
        setError(parsed.error);
        return;
      }
      const names = parsed.data.items
        .map((item) => item.name)
        .filter((name) => name && name.toLowerCase() !== "unknown");
      const dishLabel = names.length > 0 ? names.join(", ") : "the food in my photo";
      const totalCals = Math.round(
        parsed.data.items.reduce((sum, item) => sum + item.calories, 0),
      );
      const totalProtein = Math.round(
        parsed.data.items.reduce((sum, item) => sum + item.proteinG, 0),
      );
      const userQuestion = input.trim();
      const prompt = userQuestion
        ? `I scanned a photo of ${dishLabel} (~${totalCals} kcal, ~${totalProtein}g protein). ${userQuestion}`
        : `I scanned a photo of ${dishLabel} (~${totalCals} kcal, ~${totalProtein}g protein). Tell me how it fits my goals and suggest similar Swiggy options within my budget.`;
      await send(prompt);
    } catch {
      setError("Could not analyze that photo. Please try another image.");
    } finally {
      setAnalyzingPhoto(false);
    }
  }

  if (!hasProfile) {
    return (
      <Card className="flex flex-col items-center p-8 text-center">
        <NutriBot className="size-24" withFood />
        <h2 className="mt-3 text-lg font-bold text-ink">
          Set up your profile first
        </h2>
        <p className="mt-1.5 max-w-md text-sm text-muted">
          Add your diet, goals, and daily food budget so Nutri can recommend
          dishes that actually fit your day.
        </p>
        <Link
          href="/nutri/profile"
          className="mt-4 inline-flex h-11 items-center justify-center rounded-pill bg-primary px-6 text-sm font-bold text-white transition-colors hover:bg-primary-strong"
        >
          Set up profile
        </Link>
      </Card>
    );
  }

  const remainingCalories = today
    ? Math.max(0, Math.round(today.targets.calories - today.totals.calories))
    : null;
  const remainingProtein = today
    ? Math.max(0, Math.round(today.targets.proteinG - today.totals.proteinG))
    : null;

  return (
    <div className="space-y-4">
      {swiggy.status !== "connected" ? (
        <ConnectSwiggy state={swiggy} compact />
      ) : null}

      {/* Seamless single-surface chat */}
      <div className="flex flex-col gap-4">
        {/* Clean header + live context pills */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary-soft">
              <NutriBot className="size-9" withFood={false} />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-ink">Ask Nutri</h1>
              <p className="text-xs text-muted">
                Meal ideas matched to your goals &amp; daily budget
              </p>
            </div>
          </div>

          {today ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-pill bg-surface-raised px-3 py-1 font-semibold text-ink ring-1 ring-border">
                {remainingCalories} kcal left
              </span>
              <span className="rounded-pill bg-mint-soft px-3 py-1 font-semibold text-mint">
                {remainingProtein}g protein left
              </span>
              <span className="rounded-pill bg-primary-soft px-3 py-1 font-semibold text-primary-strong">
                {formatPaise(today.remainingBudgetPaise)} left
              </span>
            </div>
          ) : null}
        </div>

        {/* Message stream directly on page canvas */}
        <div className="min-h-[320px] space-y-4 py-1">
          {messages.length === 0 && !pendingText ? (
            <div className="flex flex-col items-center py-6 text-center">
              <NutriBot className="size-24" withFood />
              <h2 className="mt-3 text-base font-bold text-ink">
                What are you craving today?
              </h2>
              <p className="mt-1 max-w-sm text-sm text-muted">
                Ask for a quick snack, dinner idea, or check how your meals
                stack up against today&apos;s targets.
              </p>

              <div className="mt-5 grid w-full max-w-lg gap-2 sm:grid-cols-2">
                {QUICK_PROMPTS.map(({ label, Icon }) => (
                  <button
                    key={label}
                    type="button"
                    disabled={pending}
                    onClick={() => void send(label)}
                    className="flex items-center gap-2.5 rounded-2xl border border-border bg-surface-raised px-4 py-3 text-left text-xs font-semibold text-ink shadow-[0_1px_4px_rgb(0_0_0_/_0.03)] transition-colors hover:border-primary/40 hover:bg-primary-soft/40 disabled:opacity-60"
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                      <Icon className="size-3.5" />
                    </span>
                    <span className="leading-snug">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          {messages.map((message) => (
            <div
              key={message.id}
              className={
                message.role === "user"
                  ? "flex justify-end"
                  : "flex items-start gap-2.5"
              }
            >
              {message.role !== "user" ? (
                <div className="mt-0.5 hidden size-8 shrink-0 place-items-center rounded-full bg-primary-soft sm:grid">
                  <NutriBot
                    className="size-7"
                    withFood={false}
                    interactive={false}
                  />
                </div>
              ) : null}

              <div
                className={
                  message.role === "user"
                    ? "max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm text-white shadow-sm"
                    : "min-w-0 flex-1 space-y-2.5"
                }
              >
                {message.role === "user" ? (
                  <>
                    <p className="break-words leading-relaxed">
                      {message.content}
                    </p>
                    <p className="mt-1 text-right text-[10px] text-white/75">
                      {formatIstTime(message.createdAt)}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-border bg-surface-raised px-4 py-3 shadow-[0_1px_4px_rgb(0_0_0_/_0.03)]">
                      <p className="whitespace-pre-line break-words text-sm leading-relaxed text-ink">
                        {message.content}
                      </p>
                      {message.notice &&
                      !message.content.includes(message.notice) ? (
                        <p className="mt-2.5 rounded-xl border border-warning/25 bg-warning/10 p-2.5 text-xs leading-relaxed text-warning">
                          {message.notice}
                        </p>
                      ) : null}
                      <p className="mt-1.5 text-[10px] text-muted">
                        {formatIstTime(message.createdAt)}
                      </p>
                    </div>

                    {message.cards && message.cards.length > 0 ? (
                      <div className="space-y-3">
                        {(
                          ["food", "instamart", "dineout"] as Vertical[]
                        ).map((vertical) => {
                          const cards = (message.cards ?? []).filter(
                            (card: RecommendationCard) =>
                              card.vertical === vertical,
                          );
                          if (cards.length === 0) return null;
                          return (
                            <div key={vertical} className="space-y-2">
                              <p className="px-1 text-xs font-bold text-muted">
                                {verticalTitle(vertical)}
                              </p>
                              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                                {cards.map((card) => (
                                  <RecommendationCardView
                                    key={`${card.vertical}-${card.id}`}
                                    card={card}
                                    onDiaryUpdated={onDiaryUpdated}
                                  />
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          ))}

          {pendingText ? (
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-primary px-4 py-2.5 text-sm text-white shadow-sm">
                <p className="break-words">{pendingText}</p>
              </div>
            </div>
          ) : null}

          {pending ? (
            <div className="flex items-start gap-2.5">
              <div className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft">
                <NutriBot
                  className="size-7 animate-pulse"
                  withFood={false}
                  interactive={false}
                />
              </div>
              <div
                role="status"
                aria-live="polite"
                className="rounded-2xl rounded-tl-sm border border-border bg-surface-raised px-4 py-3 text-sm text-muted"
              >
                Checking menus &amp; your targets…
              </div>
            </div>
          ) : null}

          <div ref={bottomRef} />
        </div>

        {/* Clean bottom composer */}
        <div className="rounded-[24px] border border-border bg-surface-raised p-3 shadow-[0_6px_20px_rgb(28_28_28_/_0.05)] sm:p-3.5">
          {messages.length > 0 ? (
            <div className="mb-2.5 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin]">
              {QUICK_PROMPTS.map(({ label }) => (
                <button
                  key={label}
                  type="button"
                  disabled={pending}
                  onClick={() => void send(label)}
                  className="shrink-0 rounded-pill border border-border bg-surface px-3 py-1 text-xs font-medium text-muted transition-colors hover:border-primary/40 hover:text-ink disabled:opacity-60"
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}

          {error ? (
            <p
              role="alert"
              className="mb-2.5 rounded-xl border border-danger/20 bg-danger/5 px-3 py-2 text-xs font-medium text-danger"
            >
              {error}
            </p>
          ) : null}

          <form
            className="flex items-end gap-2 rounded-2xl border border-border bg-surface p-1.5 focus-within:border-primary"
            onSubmit={(event) => {
              event.preventDefault();
              void send(input);
            }}
          >
            <label className="min-w-0 flex-1">
              <span className="sr-only">Ask Nutri</span>
              <textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send(input);
                  }
                }}
                rows={1}
                maxLength={1000}
                disabled={pending}
                placeholder="Ask Nutri what to eat, check macros, or find snacks…"
                className="max-h-28 min-h-10 w-full resize-none bg-transparent px-3 py-2 text-sm text-ink outline-none placeholder:text-muted"
              />
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => {
                void handlePhotoUpload(event.target.files?.[0] ?? null);
                event.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={pending || analyzingPhoto}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Upload food photo"
              title={analyzingPhoto ? "Analyzing photo…" : "Upload a food photo"}
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-raised text-ink transition-colors hover:border-primary hover:text-primary disabled:opacity-40"
            >
              {analyzingPhoto ? (
                <span className="text-[11px] font-bold">…</span>
              ) : (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="size-4"
                >
                  <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                  <circle cx="12" cy="13" r="3" />
                </svg>
              )}
            </button>
            <button
              type="submit"
              disabled={pending || analyzingPhoto || input.trim().length === 0}
              aria-label="Send message"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white transition-colors hover:bg-primary-strong disabled:opacity-40"
            >
              <SendIcon className="size-4" />
            </button>
          </form>

          <p className="mt-2 text-center text-[11px] text-muted">
            Press Enter to send · Prices are item prices only; please double-check
            allergens before ordering.
          </p>
        </div>
      </div>
    </div>
  );
}
