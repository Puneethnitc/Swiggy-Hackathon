/**
 * Environment access, split into public (safe for the browser) and server-only
 * sections. Nothing here throws at import time so a missing key only fails the
 * call that actually needs it.
 */

function read(key: string, fallback = ""): string {
  return process.env[key]?.trim() || fallback;
}

function readInt(key: string, fallback: number): number {
  const parsed = Number.parseInt(read(key), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function readMode(key: string, fallback: "mock" | "live"): "mock" | "live" {
  const value = read(key, fallback);
  return value === "live" ? "live" : "mock";
}

export const clientEnv = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  appName: process.env.NEXT_PUBLIC_APP_NAME ?? "Swiggy Campus",
  demoMode: (process.env.NEXT_PUBLIC_DEMO_MODE ?? "true") === "true",
  campusEmailDomains: (
    process.env.NEXT_PUBLIC_CAMPUS_EMAIL_DOMAINS ?? ".edu,.ac.in"
  )
    .split(",")
    .map((domain) => domain.trim().toLowerCase())
    .filter(Boolean),
  defaultCampusSlug:
    process.env.NEXT_PUBLIC_DEFAULT_CAMPUS_SLUG ?? "demo-campus",
  escapeMaxPricePaise: Number.parseInt(
    process.env.NEXT_PUBLIC_ESCAPE_MAX_PRICE_PAISE ?? "12000",
    10,
  ),
  escapeMaxEtaMinutes: Number.parseInt(
    process.env.NEXT_PUBLIC_ESCAPE_MAX_ETA_MINUTES ?? "20",
    10,
  ),
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
} as const;

export function getNimConfig() {
  return {
    mode: readMode("NVIDIA_NIM_MODE", "mock"),
    baseUrl: read("NVIDIA_NIM_BASE_URL", "https://integrate.api.nvidia.com/v1"),
    apiKey: read("NVIDIA_API_KEY"),
    visionModel: read(
      "NVIDIA_NIM_VISION_MODEL",
      "nvidia/nemotron-3.5-super-vl-120b-a12b",
    ),
    textModel: read("NVIDIA_NIM_TEXT_MODEL", "qwen/qwen4-35b-a3b"),
    maxRpm: readInt("NVIDIA_NIM_MAX_RPM", 30),
    timeoutMs: readInt("NVIDIA_NIM_TIMEOUT_MS", 45_000),
    maxRetries: readInt("NVIDIA_NIM_MAX_RETRIES", 3),
  };
}

export function getMcpConfig() {
  return {
    mode: readMode("SWIGGY_MCP_MODE", "mock"),
    baseUrl: read("SWIGGY_MCP_BASE_URL", "https://mcp.swiggy.com"),
    endpoints: {
      food: read("SWIGGY_MCP_FOOD_URL", "https://mcp.swiggy.com/food"),
      instamart: read("SWIGGY_MCP_INSTAMART_URL", "https://mcp.swiggy.com/im"),
      dineout: read("SWIGGY_MCP_DINEOUT_URL", "https://mcp.swiggy.com/dineout"),
      scenes: read("SWIGGY_MCP_SCENES_URL", "https://mcp.swiggy.com/scenes"),
    },
    timeoutMs: readInt("SWIGGY_MCP_TIMEOUT_MS", 30_000),
    maxRetries: readInt("SWIGGY_MCP_MAX_RETRIES", 3),
    accessToken: read("SWIGGY_MCP_ACCESS_TOKEN"),
    refreshToken: read("SWIGGY_MCP_REFRESH_TOKEN"),
    clientId: read("SWIGGY_OAUTH_CLIENT_ID"),
    redirectUri: read(
      "SWIGGY_OAUTH_REDIRECT_URI",
      "http://localhost:3000/api/auth/swiggy/callback",
    ),
    tokenEncryptionKey: read("SWIGGY_TOKEN_ENCRYPTION_KEY"),
  };
}

export function getSupabaseConfig() {
  return {
    // Browser code keeps NEXT_PUBLIC_SUPABASE_URL. Server-side Docker uses
    // SUPABASE_SERVER_URL to reach the host gateway when supplied.
    url: read("SUPABASE_SERVER_URL", read("NEXT_PUBLIC_SUPABASE_URL")),
    anonKey: read("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    serviceRoleKey: read("SUPABASE_SERVICE_ROLE_KEY"),
  };
}

export function getAuthConfig() {
  return {
    demoOtp: read("MOCK_STUDENT_OTP", "000000"),
    cookieSecret: read("CAMPUS_PASS_COOKIE_SECRET", "demo-only-cookie-secret"),
    domains: clientEnv.campusEmailDomains,
  };
}

export function getDemoModes() {
  return {
    swiggy: getMcpConfig().mode,
    nim: getNimConfig().mode,
    demoMode: clientEnv.demoMode,
  };
}
