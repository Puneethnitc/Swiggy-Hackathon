"use client";

import type { NutriState } from "@/features/feature-3/lib/types";
import { AssistantThread } from "@/features/feature-3/components/assistant-thread";

type ReadyState = Extract<NutriState, { status: "ready" }>;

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
      today={state.today}
      hasProfile={state.profile !== null}
      onThreadUpdated={onThreadUpdated}
      onDiaryUpdated={onDiaryUpdated}
    />
  );
}
