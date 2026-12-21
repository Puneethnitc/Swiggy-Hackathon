"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { clientEnv } from "@/shared/config/env";
import { getSupabaseBrowserClient } from "@/shared/supabase/browser";
import { Button, buttonStyles } from "@/shared/ui/primitives/button";
import { EmptyState } from "@/shared/ui/primitives/empty-state";
import { ErrorState } from "@/shared/ui/primitives/error-state";
import { Skeleton } from "@/shared/ui/primitives/skeleton";
import { CampusGate } from "@/features/feature-2/components/campus-gate";
import { CreateOrder } from "@/features/feature-2/components/create-order";
import { Discovery } from "@/features/feature-2/components/discovery";
import { OrderDetail } from "@/features/feature-2/components/order-detail";
import type { Actor, SessionResult } from "@/features/feature-2/lib/types";
import { ensureSession } from "@/features/feature-2/server/actions";

type BootState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "error"; message: string }
  | { status: "ready"; actor: Actor };

type ReadySession = Extract<SessionResult, { ok: true }>;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function navigate(path: string): void {
  window.location.assign(path);
}

let cachedReadyActor: Actor | null = null;

export default function GroupOrdersEntry({ subpath }: { subpath: string[] }) {
  const [boot, setBoot] = useState<BootState>(() =>
    cachedReadyActor
      ? { status: "ready", actor: cachedReadyActor }
      : { status: "loading" },
  );

  const establish = useCallback(async (session: ReadySession) => {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.auth.setSession({
      access_token: session.accessToken,
      refresh_token: session.refreshToken,
    });
    if (error) throw new Error(error.message);
    cachedReadyActor = session.actor;
    setBoot({ status: "ready", actor: session.actor });
  }, []);

  const bootSession = useCallback(
    async (showLoading = true) => {
      if (showLoading && !cachedReadyActor) setBoot({ status: "loading" });
      const result = await ensureSession();
      if (!result.ok) {
        cachedReadyActor = null;
        if (result.reason === "no-campus-pass") {
          try {
            await getSupabaseBrowserClient().auth.signOut();
          } catch {
            // The browser client may be unconfigured; the gate still explains it.
          }
          setBoot({ status: "signed-out" });
          return;
        }
        setBoot({
          status: "error",
          message: result.message ?? "Campus session setup failed.",
        });
        return;
      }
      try {
        await establish(result);
      } catch (error) {
        setBoot({
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Could not start the campus data session.",
        });
      }
    },
    [establish],
  );

  useEffect(() => {
    void Promise.resolve().then(() => {
      void bootSession();
    });
  }, [bootSession]);

  useEffect(() => {
    if (boot.status !== "signed-out") return;
    const timer = setInterval(async () => {
      const result = await ensureSession();
      if (result.ok) {
        try {
          await establish(result);
        } catch {
          // Keep polling; the gate shows the retry path.
        }
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [boot.status, establish]);

  if (boot.status === "loading") {
    return (
      <div className="space-y-4" aria-busy="true">
        <h1 className="text-2xl font-bold">Campus Group Orders</h1>
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  }

  if (boot.status === "signed-out") {
    return (
      <CampusGate
        domains={clientEnv.campusEmailDomains}
        onCheck={() => void bootSession(true)}
      />
    );
  }

  if (boot.status === "error") {
    return (
      <ErrorState
        title="Campus group orders could not start"
        description={boot.message}
        action={
          <Button onClick={() => void bootSession()}>Try again</Button>
        }
      />
    );
  }

  if (boot.status !== "ready") return null;
  const actor = boot.actor;

  if (subpath.length === 0) {
    return <Discovery actor={actor} />;
  }

  if (subpath.length === 1 && subpath[0] === "new") {
    return (
      <CreateOrder
        actor={actor}
        onCreated={(orderId) => navigate(`/group-orders/${orderId}`)}
      />
    );
  }

  if (subpath.length === 1 && UUID_PATTERN.test(subpath[0])) {
    return (
      <OrderDetail
        actor={actor}
        orderId={subpath[0]}
        onExit={() => navigate("/group-orders")}
      />
    );
  }

  return (
    <EmptyState
      title="That group order screen does not exist"
      description="Use the campus feed to find an active order or start a new one."
      action={
        <Link href="/group-orders" className={buttonStyles("primary", "md")}>
          Back to campus orders
        </Link>
      }
    />
  );
}
