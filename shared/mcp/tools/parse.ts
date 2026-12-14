import { rupeesToPaise } from "@/shared/lib/money";

export function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return undefined;
}

export function asBoolean(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  if (value === 1 || value === "1" || value === "true") return true;
  if (value === 0 || value === "0" || value === "false") return false;
  return undefined;
}

/**
 * Live MCP money fields are rupees (numbers or display strings). Snap them to
 * integer paise at the adapter boundary.
 */
export function priceToPaise(value: unknown): number {
  const numeric = asNumber(value);
  if (numeric !== undefined) return rupeesToPaise(Math.max(0, numeric));
  if (typeof value === "string") {
    const match = value.replace(/,/g, "").match(/\d+(?:\.\d+)?/);
    if (match) return rupeesToPaise(Number(match[0]));
  }
  return 0;
}

export function unwrapData(value: unknown): Record<string, unknown> {
  const root = asRecord(value);
  return root.data !== undefined && typeof root.data === "object"
    ? asRecord(root.data)
    : root;
}
