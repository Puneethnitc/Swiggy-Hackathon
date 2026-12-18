import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkLiveRuntime } from "@/features/feature-3/server/live-runtime";

const KEYS = [
  "SWIGGY_MCP_MODE",
  "NVIDIA_NIM_MODE",
  "NVIDIA_API_KEY",
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
] as const;

const saved: Partial<Record<(typeof KEYS)[number], string | undefined>> = {};

beforeEach(() => {
  for (const key of KEYS) saved[key] = process.env[key];
});

afterEach(() => {
  for (const key of KEYS) {
    if (saved[key] === undefined) delete process.env[key];
    else process.env[key] = saved[key];
  }
});

describe("live-only runtime guard", () => {
  it("refuses mock modes and lists the missing live configuration", () => {
    process.env.SWIGGY_MCP_MODE = "mock";
    process.env.NVIDIA_NIM_MODE = "mock";
    process.env.NVIDIA_API_KEY = "";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
    const result = checkLiveRuntime();
    expect(result.ok).toBe(false);
    expect(result.missing).toContain("SWIGGY_MCP_MODE=live");
    expect(result.missing).toContain("NVIDIA_NIM_MODE=live");
    expect(result.message).toMatch(/live-only/i);
  });

  it("requires an NVIDIA API key when NIM mode is live", () => {
    process.env.SWIGGY_MCP_MODE = "live";
    process.env.NVIDIA_NIM_MODE = "live";
    process.env.NVIDIA_API_KEY = "";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
    const result = checkLiveRuntime();
    expect(result.ok).toBe(false);
    expect(result.missing).toEqual(["NVIDIA_API_KEY"]);
  });

  it("passes only when live modes, NIM key, and Supabase server config exist", () => {
    process.env.SWIGGY_MCP_MODE = "live";
    process.env.NVIDIA_NIM_MODE = "live";
    process.env.NVIDIA_API_KEY = "test-key";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "http://127.0.0.1:54321";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
    expect(checkLiveRuntime()).toEqual({ ok: true, missing: [], message: "" });
  });
});
