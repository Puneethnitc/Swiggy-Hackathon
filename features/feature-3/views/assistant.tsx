"use client";

import type { NutriMateState } from "@/features/feature-3/lib/types";
import { AssistantThread } from "@/features/feature-3/components/assistant-thread";

type ReadyState = Extract<NutriMateState, { status: "ready" }>;

export function AssistantView({
  state,
  onThreadUpdated,
  onDiaryUpdated,
}: {
  state: ReadyState;
  onThreadUpdated: (messages: ReadyState["thread"]) => void;
  onDiaryUpdated: () => Promise<void> | void;
}) {
  return (
    <AssistantThread
      messages={state.thread}
      swiggy={state.swiggy}
      hasProfile={state.profile !== null}
      onThreadUpdated={onThreadUpdated}
      onDiaryUpdated={onDiaryUpdated}
    />
  );
}
