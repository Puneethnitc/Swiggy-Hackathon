/**
 * Server-only NVIDIA NIM client (OpenAI-compatible).
 *
 * Guardrails: RPM queue, concurrency cap, timeout, 429/5xx retry with
 * Retry-After + jitter, response cache, strict JSON validation with one repair.
 * Never import this module from a client component.
 */

import type { z } from "zod";
import { getNimConfig } from "@/shared/config/env";
import { sha256Hex } from "@/shared/lib/hash";
import {
  backoffMs,
  parseRetryAfterMs,
  withRetry,
} from "@/shared/lib/retry";
import { parseJsonWithRepair } from "@/shared/nim/json";
import { mockNimResponse } from "@/shared/nim/mock";
import { RpmQueue } from "@/shared/nim/queue";

export type NimErrorCode =
  | "AUTH_REQUIRED"
  | "RATE_LIMITED"
  | "TIMEOUT"
  | "UNAVAILABLE"
  | "INVALID_RESPONSE";

export class NimError extends Error {
  readonly code: NimErrorCode;
  readonly status?: number;
  readonly retryAfterMs?: number;

  constructor(
    code: NimErrorCode,
    message: string,
    options: { status?: number; retryAfterMs?: number } = {},
  ) {
    super(message);
    this.name = "NimError";
    this.code = code;
    this.status = options.status;
    this.retryAfterMs = options.retryAfterMs;
  }
}

export function isRetryableNimError(error: unknown): boolean {
  return (
    error instanceof NimError &&
    (error.code === "RATE_LIMITED" ||
      error.code === "TIMEOUT" ||
      error.code === "UNAVAILABLE")
  );
}

type NimContent =
  | string
  | Array<
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string } }
    >;

export interface NimMessage {
  role: "system" | "user" | "assistant";
  content: NimContent;
}

export interface NimChatInput {
  messages: NimMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export interface NimChatResult {
  text: string;
  model: string;
  mode: "mock" | "live";
  cached: boolean;
}

interface ChatCompletionResponse {
  model?: string;
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
}

const responseCache = new Map<string, { text: string; model: string }>();
const CACHE_LIMIT = 100;
let queue: RpmQueue | null = null;
let queueKey = "";

function getQueue(): RpmQueue {
  const config = getNimConfig();
  const key = `${config.maxRpm}`;
  if (!queue || queueKey !== key) {
    queue = new RpmQueue({ maxRpm: config.maxRpm, maxConcurrent: 2 });
    queueKey = key;
  }
  return queue;
}

function hasImage(messages: NimMessage[]): boolean {
  return messages.some(
    (message) =>
      Array.isArray(message.content) &&
      message.content.some((part) => part.type === "image_url"),
  );
}

function extractText(body: ChatCompletionResponse): string {
  const content = body.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (part.type === "text" ? part.text ?? "" : ""))
      .join("");
  }
  return "";
}

export function resetNimRuntime(): void {
  responseCache.clear();
  queue = null;
  queueKey = "";
}

export async function chat(input: NimChatInput): Promise<NimChatResult> {
  const config = getNimConfig();
  const vision = hasImage(input.messages);
  const model = input.model ?? (vision ? config.visionModel : config.textModel);

  if (config.mode === "mock") {
    return { text: mockNimResponse(vision), model, mode: "mock", cached: false };
  }

  if (!config.apiKey) {
    throw new NimError(
      "AUTH_REQUIRED",
      "NVIDIA_NIM_MODE=live but NVIDIA_API_KEY is not set.",
    );
  }

  const cacheKey = await sha256Hex(
    JSON.stringify({
      model,
      messages: input.messages,
      temperature: input.temperature ?? 0,
      jsonMode: input.jsonMode ?? false,
    }),
  );
  const cached = responseCache.get(cacheKey);
  if (cached) {
    return { text: cached.text, model: cached.model, mode: "live", cached: true };
  }

  const text = await withRetry(
    () =>
      getQueue().run(async () => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), config.timeoutMs);
        try {
          const response = await fetch(`${config.baseUrl}/chat/completions`, {
            method: "POST",
            headers: {
              authorization: `Bearer ${config.apiKey}`,
              "content-type": "application/json",
            },
            body: JSON.stringify({
              model,
              messages: input.messages,
              temperature: input.temperature ?? 0,
              ...(input.maxTokens ? { max_tokens: input.maxTokens } : {}),
              ...(input.jsonMode
                ? { response_format: { type: "json_object" } }
                : {}),
            }),
            signal: controller.signal,
            cache: "no-store",
          });

          if (!response.ok) {
            const retryAfterMs = parseRetryAfterMs(
              response.headers.get("retry-after"),
            );
            if (response.status === 401 || response.status === 403) {
              throw new NimError(
                "AUTH_REQUIRED",
                "NVIDIA NIM rejected the API key.",
                { status: response.status },
              );
            }
            if (response.status === 429) {
              throw new NimError(
                "RATE_LIMITED",
                "NVIDIA NIM rate limit hit; backing off.",
                { status: response.status, retryAfterMs },
              );
            }
            if (response.status >= 500) {
              throw new NimError(
                "UNAVAILABLE",
                `NVIDIA NIM is unavailable (${response.status}).`,
                { status: response.status, retryAfterMs },
              );
            }
            throw new NimError(
              "UNAVAILABLE",
              `NVIDIA NIM request failed (${response.status}).`,
              { status: response.status },
            );
          }

          const body = (await response.json()) as ChatCompletionResponse;
          const content = extractText(body);
          if (!content.trim()) {
            throw new NimError(
              "INVALID_RESPONSE",
              "NVIDIA NIM returned an empty completion.",
            );
          }
          return { text: content, model: body.model ?? model };
        } catch (error) {
          if (error instanceof NimError) throw error;
          if (error instanceof Error && error.name === "AbortError") {
            throw new NimError(
              "TIMEOUT",
              `NVIDIA NIM timed out after ${config.timeoutMs}ms.`,
            );
          }
          throw new NimError("UNAVAILABLE", "NVIDIA NIM is unreachable.");
        } finally {
          clearTimeout(timer);
        }
      }),
    {
      attempts: config.maxRetries,
      isRetryable: isRetryableNimError,
      retryAfterMs: (error) =>
        error instanceof NimError ? error.retryAfterMs : undefined,
      onRetry: ({ delayMs }) => {
        // Keep the delay visible in server logs during rehearsal.
        console.info(
          `[nim] retrying in ${delayMs}ms (${backoffMs(0, { jitterRatio: 0 })}ms base)`,
        );
      },
    },
  );

  if (responseCache.size >= CACHE_LIMIT) {
    const oldest = responseCache.keys().next().value;
    if (oldest) responseCache.delete(oldest);
  }
  responseCache.set(cacheKey, { text: text.text, model: text.model });

  return { text: text.text, model: text.model, mode: "live", cached: false };
}

export interface NimStructuredResult<T> {
  data: T;
  mode: "mock" | "live";
  model: string;
  repaired: boolean;
}

/**
 * One vision call, then (only if JSON is invalid) one text-model repair call.
 */
export async function visionJson<T>(input: {
  imageDataUrl: string;
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T>;
  model?: string;
}): Promise<NimStructuredResult<T>> {
  const config = getNimConfig();
  const messages: NimMessage[] = [
    { role: "system", content: input.systemPrompt },
    {
      role: "user",
      content: [
        { type: "text", text: input.userPrompt },
        { type: "image_url", image_url: { url: input.imageDataUrl } },
      ],
    },
  ];

  const first = await chat({
    messages,
    model: input.model ?? config.visionModel,
    jsonMode: true,
  });

  const parsed = await parseJsonWithRepair({
    text: first.text,
    schema: input.schema,
    repair: async (failure, raw) => {
      const repair = await chat({
        model: config.textModel,
        jsonMode: true,
        messages: [
          { role: "system", content: input.systemPrompt },
          {
            role: "user",
            content: `The previous answer failed JSON validation: ${failure}\n\nPrevious answer:\n${raw.slice(
              0,
              6000,
            )}\n\nReturn only corrected JSON that matches the required schema.`,
          },
        ],
      });
      return repair.text;
    },
  });

  return {
    data: parsed.data,
    mode: first.mode,
    model: first.model,
    repaired: parsed.repaired,
  };
}

export async function textJson<T>(input: {
  systemPrompt: string;
  userPrompt: string;
  schema: z.ZodType<T>;
  model?: string;
}): Promise<NimStructuredResult<T>> {
  const config = getNimConfig();
  const first = await chat({
    messages: [
      { role: "system", content: input.systemPrompt },
      { role: "user", content: input.userPrompt },
    ],
    model: input.model ?? config.textModel,
    jsonMode: true,
  });

  const parsed = await parseJsonWithRepair({
    text: first.text,
    schema: input.schema,
    repair: async (failure, raw) => {
      const repair = await chat({
        model: input.model ?? config.textModel,
        jsonMode: true,
        messages: [
          { role: "system", content: input.systemPrompt },
          {
            role: "user",
            content: `The previous answer failed JSON validation: ${failure}\n\nPrevious answer:\n${raw.slice(
              0,
              6000,
            )}\n\nReturn only corrected JSON.`,
          },
        ],
      });
      return repair.text;
    },
  });

  return {
    data: parsed.data,
    mode: first.mode,
    model: first.model,
    repaired: parsed.repaired,
  };
}
