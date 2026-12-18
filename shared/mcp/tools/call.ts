import { getMcpConfig } from "@/shared/config/env";
import { McpClient, type McpServer } from "@/shared/mcp/client";
import { McpError } from "@/shared/mcp/errors";
import { mockMcpCall } from "@/shared/mcp/mock";
import { resolveMcpAccessToken } from "@/shared/mcp/oauth";

/**
 * Single entry point for typed wrappers. Mock mode never touches the network.
 * Live mode fails loudly when no token is present instead of silently mocking.
 *
 * Live mode reuses one MCP client per server so the JSON-RPC session is
 * initialized once instead of on every tool call. Re-initializing per call
 * triples the number of HTTP requests and trips Swiggy's rate limiter.
 */
const clientCache = new Map<string, McpClient>();

function cacheKey(server: McpServer, token: string): string {
  return `${server}:${token.slice(-16)}`;
}

async function cachedClient(
  server: McpServer,
  token: string,
): Promise<McpClient> {
  const key = cacheKey(server, token);
  const cached = clientCache.get(key);
  if (cached) return cached;
  const client = new McpClient(server, { token });
  clientCache.set(key, client);
  return client;
}

function evictClient(server: McpServer, token: string): void {
  clientCache.delete(cacheKey(server, token));
}

export async function runMcpTool<T>(
  server: McpServer,
  tool: string,
  args: Record<string, unknown>,
  map: (raw: unknown) => T,
  options: { retry?: boolean } = {},
): Promise<T> {
  const config = getMcpConfig();

  if (config.mode === "mock") {
    return map(mockMcpCall(server, tool, args));
  }

  const token = await resolveMcpAccessToken();
  if (!token) {
    throw new McpError(
      "AUTH_REQUIRED",
      "SWIGGY_MCP_MODE=live but no Swiggy OAuth token is available.",
    );
  }

  // First attempt reuses the cached session; if the session has gone stale on
  // Swiggy's side the call throws, so we evict and retry once with a fresh
  // handshake instead of surfacing a confusing error to the user.
  try {
    const client = await cachedClient(server, token);
    const raw = await client.callTool(tool, args, {
      retry: options.retry ?? false,
    });
    return map(raw);
  } catch (error) {
    // One concise failure log: gateway throttles (429) are otherwise invisible
    // and the UI can only show a generic error.
    console.warn(
      `[swiggy-mcp] ${server}.${tool} failed:`,
      error instanceof Error
        ? `${(error as McpError).code ?? "ERROR"}: ${error.message}`
        : String(error),
    );
    const retryable =
      error instanceof McpError &&
      (error.code === "UNAVAILABLE" ||
        error.code === "AUTH_REQUIRED" ||
        error.code === "TIMEOUT" ||
        error.code === "INVALID_RESPONSE");
    if (!retryable) throw error;
    evictClient(server, token);
    const client = await cachedClient(server, token);
    const raw = await client.callTool(tool, args, {
      retry: options.retry ?? false,
    });
    return map(raw);
  }
}