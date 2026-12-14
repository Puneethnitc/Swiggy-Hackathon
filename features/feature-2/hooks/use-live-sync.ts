"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/shared/supabase/browser";
import type { LiveMode } from "@/features/feature-2/lib/types";

const CHANNEL_PREFIX = "feature-2:campus-orders:";
const POLL_MS = 3000;

interface BroadcastSender {
  send: (message: {
    type: "broadcast";
    event: string;
    payload: Record<string, unknown>;
  }) => Promise<unknown>;
}

/**
 * Live sync strategy:
 * - Supabase broadcast is the fast path. Every mutation sends on the campus
 *   channel, which gives sub-2s updates even though the local Realtime build
 *   does not deliver RLS-scoped postgres_changes for GoTrue user tokens.
 * - postgres_changes is subscribed too, so it works automatically where the
 *   Realtime build supports it.
 * - While connecting or after a socket error, poll every 3s and tell the UI to
 *   show the reconnect banner.
 */
export function useLiveSync({
  campusId,
  orderId,
  onChange,
}: {
  campusId: string;
  orderId?: string;
  onChange: () => void;
}) {
  const [mode, setMode] = useState<LiveMode>("connecting");
  const [retryNonce, setRetryNonce] = useState(0);
  const onChangeRef = useRef(onChange);
  const channelRef = useRef<BroadcastSender | null>(null);
  const modeRef = useRef<LiveMode>("connecting");

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    let cancelled = false;
    let pollTimer: ReturnType<typeof setInterval> | undefined;
    let connectTimer: ReturnType<typeof setTimeout> | undefined;
    let client: ReturnType<typeof getSupabaseBrowserClient> | null = null;
    let channel: RealtimeChannel | null = null;

    const setCurrentMode = (next: LiveMode) => {
      modeRef.current = next;
      if (!cancelled) setMode(next);
    };
    const startPolling = () => {
      if (pollTimer) return;
      pollTimer = setInterval(() => onChangeRef.current(), POLL_MS);
    };
    const stopPolling = () => {
      if (pollTimer) clearInterval(pollTimer);
      pollTimer = undefined;
    };

    try {
      client = getSupabaseBrowserClient();
      channel = client.channel(`${CHANNEL_PREFIX}${campusId}`, {
        config: { broadcast: { self: false } },
      });
      channelRef.current = channel as unknown as BroadcastSender;

      channel.on("broadcast", { event: "changed" }, (message) => {
        const payload = message.payload as { orderId?: unknown } | undefined;
        if (
          orderId &&
          typeof payload?.orderId === "string" &&
          payload.orderId !== orderId
        ) {
          return;
        }
        onChangeRef.current();
      });

      channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "group_orders",
          filter: orderId
            ? `id=eq.${orderId}`
            : `campus_id=eq.${campusId}`,
        },
        () => onChangeRef.current(),
      );

      if (orderId) {
        channel.on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "group_order_members",
            filter: `order_id=eq.${orderId}`,
          },
          () => onChangeRef.current(),
        );
        channel.on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "group_order_items",
            filter: `order_id=eq.${orderId}`,
          },
          () => onChangeRef.current(),
        );
      } else {
        channel.on(
          "postgres_changes",
          { event: "*", schema: "public", table: "group_order_members" },
          () => onChangeRef.current(),
        );
        channel.on(
          "postgres_changes",
          { event: "*", schema: "public", table: "group_order_items" },
          () => onChangeRef.current(),
        );
      }

      startPolling();
      connectTimer = setTimeout(() => {
        if (modeRef.current === "connecting") setCurrentMode("polling");
      }, 2500);

      channel.subscribe((status) => {
        if (cancelled) return;
        if (status === "SUBSCRIBED") {
          if (connectTimer) clearTimeout(connectTimer);
          stopPolling();
          setCurrentMode("live");
          return;
        }
        if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          startPolling();
          setCurrentMode("polling");
        }
      });
    } catch {
      setCurrentMode("polling");
      startPolling();
    }

    return () => {
      cancelled = true;
      if (connectTimer) clearTimeout(connectTimer);
      stopPolling();
      channelRef.current = null;
      if (client && channel) void client.removeChannel(channel);
    };
  }, [campusId, orderId, retryNonce]);

  const notify = useCallback(async (changedOrderId: string) => {
    const sender = channelRef.current;
    if (modeRef.current !== "live" || !sender) return false;
    try {
      await sender.send({
        type: "broadcast",
        event: "changed",
        payload: { orderId: changedOrderId, at: Date.now() },
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  const retry = useCallback(() => setRetryNonce((value) => value + 1), []);

  return { mode, notify, retry };
}
