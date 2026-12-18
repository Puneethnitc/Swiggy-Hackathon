"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/shared/ui/primitives/button";
import { Card } from "@/shared/ui/primitives/card";
import { formatIstTime } from "@/features/feature-3/lib/dates";
import type {
  AssistantMessage,
  RecommendationCard,
  SwiggyConnectionState,
  Vertical,
} from "@/features/feature-3/lib/types";
import { sendAssistantMessage } from "@/features/feature-3/server/actions";
import { ConnectSwiggy } from "@/features/feature-3/components/connect-swiggy";
import { LiveDataBadge } from "@/features/feature-3/components/live-data-badge";
import { RecommendationCardView } from "@/features/feature-3/components/recommendation-card";

const QUICK_PROMPTS = [
  "What should I eat for dinner?",
  "Find healthy snacks under ₹150",
  "Suggest a place to eat out",
  "How am I doing today?",
];

function verticalTitle(vertical: Vertical): string {
  if (vertical === "food") return "Live Food delivery options";
  if (vertical === "instamart") return "Live Instamart options";
  return "Live Dineout restaurants";
}

export function AssistantThread({
  messages,
  swiggy,
  hasProfile,
  onThreadUpdated,
  onDiaryUpdated,
}: {
  messages: AssistantMessage[];
  swiggy: SwiggyConnectionState;
  hasProfile: boolean;
  onThreadUpdated: (messages: AssistantMessage[]) => void;
  onDiaryUpdated: () => Promise<void> | void;
}) {
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [pendingText, setPendingText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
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
        return;
      }
      onThreadUpdated(result.data.messages);
      await onDiaryUpdated();
    } finally {
      setPending(false);
      setPendingText(null);
    }
  }

  if (!hasProfile) {
    return (
      <Card className="p-5 text-center">
        <p className="text-base font-semibold">Create your profile first</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted">
          NutriMate needs your diet, estimated targets, and budget before it can
          give grounded recommendations.
        </p>
        <Link
          href="/nutrimate/profile"
          className="mt-3 inline-flex min-h-11 items-center justify-center rounded-pill bg-primary px-4 text-sm font-semibold text-white"
        >
          Go to profile
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <ConnectSwiggy state={swiggy} compact />

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Ask NutriMate</h2>
            <p className="mt-1 text-sm text-muted">
              Two-stage assistant: NIM plans strictly, then NutriMate queries
              live Swiggy search and ranks results deterministically.
            </p>
          </div>
          <LiveDataBadge tone="primary">Food-only guardrails</LiveDataBadge>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={pending}
              onClick={() => void send(prompt)}
              className="max-w-full rounded-pill border border-border bg-surface px-3 py-1.5 text-left text-xs font-medium text-ink hover:border-primary/40 disabled:opacity-60"
            >
              {prompt}
            </button>
          ))}
        </div>

        <div className="mt-4 max-h-[55vh] space-y-3 overflow-y-auto pr-0.5">
          {messages.length === 0 && !pendingText ? (
            <div className="rounded-card border border-dashed border-border bg-surface p-5 text-center">
              <p className="text-sm font-semibold">Start with a food question</p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted">
                Try what to eat for dinner, healthy snacks under your budget, or
                where to eat out. Off-topic requests never trigger Swiggy calls.
              </p>
            </div>
          ) : null}

          {messages.map((message) => (
            <div
              key={message.id}
              className={
                message.role === "user"
                  ? "flex justify-end"
                  : "flex justify-start"
              }
            >
              <div
                className={
                  message.role === "user"
                    ? "max-w-[88%] rounded-card rounded-br-md bg-primary px-3.5 py-2.5 text-sm text-white"
                    : "w-full min-w-0 space-y-2"
                }
              >
                {message.role === "user" ? (
                  <>
                    <p className="break-words">{message.content}</p>
                    <p className="mt-1 text-right text-[10px] text-white/70">
                      {formatIstTime(message.createdAt)} IST
                    </p>
                  </>
                ) : (
                  <>
                    <div className="rounded-card rounded-bl-md border border-border bg-surface-raised p-3.5">
                      <p className="whitespace-pre-line break-words text-sm leading-relaxed">
                        {message.content}
                      </p>
                      {message.notice ? (
                        <p className="mt-2 rounded-xl border border-warning/25 bg-warning/10 p-2.5 text-xs leading-relaxed">
                          {message.notice}
                        </p>
                      ) : null}
                      <p className="mt-2 text-[10px] text-muted">
                        {formatIstTime(message.createdAt)} IST
                      </p>
                    </div>
                    {message.cards && message.cards.length > 0 ? (
                      <div className="space-y-2">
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
                              <p className="px-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
                                {verticalTitle(vertical)}
                              </p>
                              {cards.map((card) => (
                                <RecommendationCardView
                                  key={`${card.vertical}-${card.id}`}
                                  card={card}
                                  onDiaryUpdated={onDiaryUpdated}
                                />
                              ))}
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
              <div className="max-w-[88%] rounded-card rounded-br-md bg-primary px-3.5 py-2.5 text-sm text-white">
                <p className="break-words">{pendingText}</p>
              </div>
            </div>
          ) : null}

          {pending ? (
            <div className="flex justify-start">
              <div className="rounded-card rounded-bl-md border border-border bg-surface-raised p-3.5 text-sm text-muted">
                Planning and checking live data…
              </div>
            </div>
          ) : null}
          <div ref={bottomRef} />
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-3 rounded-xl border border-danger/20 bg-danger/5 p-3 text-sm font-medium text-danger"
          >
            {error}
          </p>
        ) : null}

        <form
          className="mt-3 flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void send(input);
          }}
        >
          <label className="min-w-0 flex-1">
            <span className="sr-only">Ask NutriMate</span>
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              rows={2}
              maxLength={1000}
              disabled={pending}
              placeholder="Ask about food, snacks, eating out, or today's progress…"
              className="w-full min-w-0 rounded-xl border border-border bg-surface-raised p-3 text-sm outline-none focus:border-primary"
            />
          </label>
          <Button
            type="submit"
            disabled={pending || input.trim().length === 0}
          >
            {pending ? "…" : "Send"}
          </Button>
        </form>

        <p className="mt-2 text-[11px] leading-relaxed text-muted">
          NutriMate never places orders, books tables, collects payments, or
          imports order history. Live recommendations show only returned Swiggy
          fields and are not medical advice.
        </p>
      </Card>
    </div>
  );
}
