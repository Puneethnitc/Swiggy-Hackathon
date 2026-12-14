/**
 * Server-only Supabase clients. The service-role client bypasses RLS and may
 * only be used inside server actions / route handlers.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "@/shared/config/env";
import type { Database } from "@/shared/supabase/types";

let serviceClient: SupabaseClient<Database> | null = null;
let anonClient: SupabaseClient<Database> | null = null;

export function isSupabaseServerConfigured(): boolean {
  const config = getSupabaseConfig();
  return Boolean(config.url && config.serviceRoleKey);
}

export function getSupabaseServiceClient(): SupabaseClient<Database> {
  const config = getSupabaseConfig();
  if (!config.url || !config.serviceRoleKey) {
    throw new Error(
      "Supabase server env is missing (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).",
    );
  }
  if (!serviceClient) {
    serviceClient = createClient<Database>(config.url, config.serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return serviceClient;
}

/**
 * Anon client for server-side reads that should still respect RLS. Prefer the
 * service client only for privileged order transitions.
 */
export function getSupabaseAnonClient(): SupabaseClient<Database> {
  const config = getSupabaseConfig();
  if (!config.url || !config.anonKey) {
    throw new Error(
      "Supabase anon env is missing (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY).",
    );
  }
  if (!anonClient) {
    anonClient = createClient<Database>(config.url, config.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return anonClient;
}
