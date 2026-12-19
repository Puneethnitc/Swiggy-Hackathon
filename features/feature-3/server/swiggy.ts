import { getMcpConfig } from "@/shared/config/env";
import { getAddresses } from "@/shared/mcp/tools/food";
import {
  readStoredTokens,
  resolveMcpAccessToken,
} from "@/shared/mcp/oauth";
import type { SwiggyConnectionState } from "@/features/feature-3/lib/types";
import { Feature3Error } from "@/features/feature-3/server/errors";

const ADDRESS_CACHE_TTL_MS = 5 * 60 * 1000;
let cachedAddress: { id: string; at: number } | null = null;

export function resetSwiggyAddressCache(): void {
  cachedAddress = null;
}

/**
 * Live Food and Instamart search tools require a saved Swiggy addressId.
 * Resolve the first saved address and reuse it briefly to avoid an extra
 * MCP round-trip on every recommendation request.
 */
export async function resolveSwiggyAddressId(): Promise<string> {
  if (cachedAddress && Date.now() - cachedAddress.at < ADDRESS_CACHE_TTL_MS) {
    return cachedAddress.id;
  }
  const addresses = await getAddresses();
  const id = addresses.find((address) => address.id.trim().length > 0)?.id;
  if (!id) {
    throw new Feature3Error(
      "NOT_FOUND",
      "No saved Swiggy delivery address was found. Add or select a delivery address in Swiggy, then try again.",
    );
  }
  cachedAddress = { id, at: Date.now() };
  return id;
}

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
