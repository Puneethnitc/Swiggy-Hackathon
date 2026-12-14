import type { z } from "zod";

export class NimJsonError extends Error {
  readonly raw: string;
  readonly detail: string;

  constructor(message: string, raw: string, detail: string) {
    super(message);
    this.name = "NimJsonError";
    this.raw = raw;
    this.detail = detail;
  }
}

/**
 * Pulls the first JSON object/array out of model output, tolerating code
 * fences and prose before/after the payload.
 */
export function extractJsonText(input: string): string {
  let text = input.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) text = fenced[1].trim();

  const start = text.search(/[[{]/);
  if (start < 0) return text;

  const opening = text[start];
  const closing = opening === "{" ? "}" : "]";
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = start; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
      continue;
    }
    if (char === opening) depth += 1;
    if (char === closing) {
      depth -= 1;
      if (depth === 0) return text.slice(start, index + 1);
    }
  }
  return text.slice(start);
}

export function parseJsonText(text: string): unknown {
  return JSON.parse(extractJsonText(text)) as unknown;
}

export function formatZodError(error: z.ZodError): string {
  return error.issues
    .slice(0, 4)
    .map((issue) => `${issue.path.join(".") || "root"}: ${issue.message}`)
    .join("; ");
}

export interface StrictParseResult<T> {
  ok: boolean;
  data?: T;
  detail?: string;
}

export function parseStrictJson<T>(
  text: string,
  schema: z.ZodType<T>,
): StrictParseResult<T> {
  let parsed: unknown;
  try {
    parsed = parseJsonText(text);
  } catch (error) {
    return {
      ok: false,
      detail: error instanceof Error ? error.message : "Invalid JSON",
    };
  }
  const result = schema.safeParse(parsed);
  if (!result.success) {
    return { ok: false, detail: formatZodError(result.error) };
  }
  return { ok: true, data: result.data };
}

export interface RepairedParseResult<T> {
  data: T;
  repaired: boolean;
  raw: string;
}

/**
 * Validate model output once. On failure, call the repair function once and
 * validate the replacement. Anything still invalid is surfaced as NimJsonError.
 */
export async function parseJsonWithRepair<T>(input: {
  text: string;
  schema: z.ZodType<T>;
  repair?: (failure: string, raw: string) => Promise<string>;
}): Promise<RepairedParseResult<T>> {
  const first = parseStrictJson(input.text, input.schema);
  if (first.ok && first.data !== undefined) {
    return { data: first.data, repaired: false, raw: input.text };
  }

  if (!input.repair) {
    throw new NimJsonError(
      "NIM returned JSON that did not match the schema.",
      input.text,
      first.detail ?? "unknown validation error",
    );
  }

  const repairedText = await input.repair(
    first.detail ?? "unknown validation error",
    input.text,
  );
  const second = parseStrictJson(repairedText, input.schema);
  if (second.ok && second.data !== undefined) {
    return { data: second.data, repaired: true, raw: repairedText };
  }

  throw new NimJsonError(
    "NIM returned invalid JSON twice.",
    repairedText,
    second.detail ?? "unknown validation error",
  );
}
