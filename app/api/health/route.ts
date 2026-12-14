import { getMcpConfig, getNimConfig, getSupabaseConfig } from "@/shared/config/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const mcp = getMcpConfig();
  const nim = getNimConfig();
  const supabase = getSupabaseConfig();

  return Response.json({
    ok: true,
    app: "swiggy-campus",
    version: "0.1.0",
    time: new Date().toISOString(),
    services: {
      mcp: {
        mode: mcp.mode,
        tokenPresent: Boolean(mcp.accessToken),
      },
      nim: {
        mode: nim.mode,
        keyPresent: Boolean(nim.apiKey),
      },
      supabase: {
        urlConfigured: Boolean(supabase.url),
        anonKeyConfigured: Boolean(supabase.anonKey),
        serviceRoleConfigured: Boolean(supabase.serviceRoleKey),
      },
    },
  });
}
