"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { clientEnv } from "@/shared/config/env";
import type { Database } from "@/shared/supabase/types";

let browserClient: SupabaseClient<Database> | null = null;

export function isSupabaseBrowserConfigured(): boolean {
  return Boolean(clientEnv.supabaseUrl && clientEnv.supabaseAnonKey);
}

/**
 * Anon-key browser client. RLS is the only thing protecting data here.
 */
export function getSupabaseBrowserClient(): SupabaseClient<Database> {
  if (!clientEnv.supabaseUrl || !clientEnv.supabaseAnonKey) {
    throw new Error(
      "Supabase browser env is missing (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY).",
    );
  }
  if (!browserClient) {
    browserClient = createClient<Database>(
      clientEnv.supabaseUrl,
      clientEnv.supabaseAnonKey,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      },
    );
  }
  return browserClient;
}
