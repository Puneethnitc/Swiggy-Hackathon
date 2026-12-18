"use client";

import { useState } from "react";
import { Card } from "@/shared/ui/primitives/card";
import { formatIstTime } from "@/features/feature-3/lib/dates";
import type { NotificationItem } from "@/features/feature-3/lib/types";
import { markNotification } from "@/features/feature-3/server/actions";

export function NotificationList({
  items,
  onUpdated,
}: {
  items: NotificationItem[];
  onUpdated: (items: NotificationItem[]) => void;
}) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function update(id: string, status: "read" | "dismissed") {
    setError(null);
    setPendingId(id);
    try {
      const result = await markNotification({ id, status });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      onUpdated(result.data);
    } finally {
      setPendingId(null);
    }
  }

  if (items.length === 0) return null;

  return (
    <section aria-label="In-app notifications" className="space-y-2">
      {error ? (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
      {items.slice(0, 6).map((item) => (
        <Card
          key={item.id}
          className={`p-3.5 ${
            item.status === "unread" ? "border-primary/30 bg-primary-soft/60" : ""
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-semibold">
                {item.status === "unread" ? (
                  <span
                    aria-label="Unread"
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                  />
                ) : null}
                <span className="break-words">{item.title}</span>
              </p>
              <p className="mt-1 break-words text-xs leading-relaxed text-muted">
                {item.body}
              </p>
              <p className="mt-1.5 text-[10px] text-muted">
                {formatIstTime(item.createdAt)} IST · in-app only
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              {item.status === "unread" ? (
                <button
                  type="button"
                  disabled={pendingId === item.id}
                  onClick={() => void update(item.id, "read")}
                  className="text-[11px] font-semibold text-primary-strong disabled:opacity-60"
                >
                  Mark read
                </button>
              ) : null}
              {item.status !== "dismissed" ? (
                <button
                  type="button"
                  disabled={pendingId === item.id}
                  onClick={() => void update(item.id, "dismissed")}
                  className="text-[11px] font-medium text-muted disabled:opacity-60"
                >
                  Dismiss
                </button>
              ) : null}
            </div>
          </div>
        </Card>
      ))}
    </section>
  );
}
