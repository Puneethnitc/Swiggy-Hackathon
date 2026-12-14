import { getMcpConfig } from "@/shared/config/env";
import { McpClient, type McpServer } from "@/shared/mcp/client";
import { McpError } from "@/shared/mcp/errors";
import { mockMcpCall } from "@/shared/mcp/mock";
import { resolveMcpAccessToken } from "@/shared/mcp/oauth";

/**
 * Single entry point for typed wrappers. Mock mode never touches the network.
 * Live mode fails loudly when no token is present instead of silently mocking.
 */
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

  const client = new McpClient(server, { token });
  const raw = await client.callTool(tool, args, {
    retry: options.retry ?? false,
  });
  return map(raw);
}
