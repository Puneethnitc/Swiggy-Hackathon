import { getMcpConfig, getNimConfig } from "@/shared/config/env";
import { getSupabaseConfig } from "@/shared/config/env";
import type { RuntimeCheck } from "@/features/feature-3/lib/types";

/**
 * Feature 3 is live-only by contract. There is no mock fallback: if either
 * NVIDIA NIM or Swiggy MCP is not configured in live mode, the feature shows a
 * configuration error instead of inventing data.
 */
export function checkLiveRuntime(): RuntimeCheck {
  const mcp = getMcpConfig();
  const nim = getNimConfig();
  const supabase = getSupabaseConfig();
  const missing: string[] = [];

  if (mcp.mode !== "live") {
    missing.push("SWIGGY_MCP_MODE=live");
  }
  if (nim.mode !== "live") {
    missing.push("NVIDIA_NIM_MODE=live");
  }
  if (nim.mode === "live" && !nim.apiKey) {
    missing.push("NVIDIA_API_KEY");
  }
  if (!supabase.url) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!supabase.serviceRoleKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");

  if (missing.length === 0) {
    return { ok: true, missing: [], message: "" };
  }

  return {
    ok: false,
    missing,
    message:
      "NutriMate is live-only and cannot start until the runtime is configured. Set the missing values in .env.local and restart the server. No mock or demo catalog is used.",
  };
}

export function liveRuntimeError(): Error | null {
  const check = checkLiveRuntime();
  if (check.ok) return null;
  return new Error(`${check.message} Missing: ${check.missing.join(", ")}.`);
}
