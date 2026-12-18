import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseServiceClient } from "@/shared/supabase/server";

/**
 * The shared generated Database type is frozen and does not include the
 * feature3_* tables. Feature 3 keeps its schema additive and uses this
 * feature-local untyped client for feature3_* queries only, always scoped to
 * the resolved actor profile id.
 */
export type Feature3Db = SupabaseClient;

export function getFeature3Db(): Feature3Db {
  return getSupabaseServiceClient() as unknown as Feature3Db;
}

export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

export function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function asNullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

export function asNumber(value: unknown, fallback = 0): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function asNullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const parsed = asNumber(value, Number.NaN);
  return Number.isFinite(parsed) ? parsed : null;
}

export function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}
