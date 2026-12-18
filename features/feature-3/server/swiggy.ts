import { getMcpConfig } from "@/shared/config/env";
import {
  readStoredTokens,
  resolveMcpAccessToken,
} from "@/shared/mcp/oauth";
import type { SwiggyConnectionState } from "@/features/feature-3/lib/types";

export async function getSwiggyConnectionState(): Promise<SwiggyConnectionState> {
  const config = getMcpConfig();
  if (config.mode !== "live") {
    return {
      status: "config-error",
      message: "SWIGGY_MCP_MODE=live is required for live Swiggy data.",
    };
  }
  if (config.accessToken) {
    return { status: "connected" };
  }
  const stored = await readStoredTokens();
  if (!stored) {
    return {
      status: "connect",
      message: "Connect Swiggy to search live Food, Instamart, and Dineout data.",
    };
  }
  const token = await resolveMcpAccessToken();
  if (!token) {
    return {
      status: "reconnect",
      message:
        "Your Swiggy session could not be refreshed. Reconnect Swiggy to continue.",
    };
  }
  return { status: "connected" };
}
