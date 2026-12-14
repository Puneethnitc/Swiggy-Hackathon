import { getMcpConfig } from "@/shared/config/env";
import {
  errorMessageFromBody,
  isRetryableMcpError,
  McpError,
} from "@/shared/mcp/errors";
import { parseRetryAfterMs, withRetry } from "@/shared/lib/retry";

export const MCP_PROTOCOL_VERSION = "2025-06-18";

export type McpServer = "food" | "instamart" | "dineout" | "scenes";

export interface McpToolSummary {
  name: string;
  description?: string;
  inputSchema?: unknown;
}

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: number;
  method: string;
  params?: unknown;
}

interface JsonRpcResponse {
  jsonrpc: "2.0";
  id?: number;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface McpClientOptions {
  token?: string;
  endpoint?: string;
  timeoutMs?: number;
  maxRetries?: number;
  fetchImpl?: FetchLike;
}

function responseForId(
  payload: unknown,
  id: number | undefined,
): JsonRpcResponse | null {
  if (id === undefined) return null;
  if (Array.isArray(payload)) {
    return (
      (payload.find(
        (entry): entry is JsonRpcResponse =>
          typeof entry === "object" &&
          entry !== null &&
          (entry as JsonRpcResponse).id === id,
      ) as JsonRpcResponse | undefined) ?? null
    );
  }
  if (
    typeof payload === "object" &&
    payload !== null &&
    (payload as JsonRpcResponse).jsonrpc === "2.0"
  ) {
    return payload as JsonRpcResponse;
  }
  return null;
}

async function readRpcPayload(
  response: Response,
  id: number | undefined,
): Promise<JsonRpcResponse | null> {
  const body = await response.text();
  if (!body.trim()) return null;

  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("text/event-stream")) {
    for (const line of body.split(/\r?\n/)) {
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const match = responseForId(JSON.parse(data), id);
        if (match) return match;
      } catch {
        // Keep scanning; some SSE frames are not JSON-RPC payloads.
      }
    }
    throw new McpError(
      "INVALID_RESPONSE",
      "Swiggy MCP stream ended without a JSON-RPC response.",
    );
  }

  try {
    return responseForId(JSON.parse(body), id);
  } catch {
    throw new McpError(
      "INVALID_RESPONSE",
      `Swiggy MCP returned non-JSON: ${body.slice(0, 160)}`,
    );
  }
}

export class McpClient {
  private readonly server: McpServer;
  private readonly token?: string;
  private readonly endpoint: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: FetchLike;
  private nextId = 1;
  private sessionId?: string;
  private initialized = false;

  constructor(server: McpServer, options: McpClientOptions = {}) {
    const config = getMcpConfig();
    this.server = server;
    this.token = options.token;
    this.endpoint = options.endpoint ?? config.endpoints[server];
    this.timeoutMs = options.timeoutMs ?? config.timeoutMs;
    this.maxRetries = options.maxRetries ?? config.maxRetries;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    await this.send(
      {
        jsonrpc: "2.0",
        id: this.nextId++,
        method: "initialize",
        params: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: {},
          clientInfo: { name: "swiggyhack-campus", version: "0.1.0" },
        },
      },
      { retry: true },
    );
    await this.send(
      { jsonrpc: "2.0", method: "notifications/initialized" },
      { retry: false },
    );
    this.initialized = true;
  }

  async listTools(): Promise<McpToolSummary[]> {
    await this.initialize();
    const response = await this.send(
      { jsonrpc: "2.0", id: this.nextId++, method: "tools/list" },
      { retry: true },
    );
    const result = response?.result as { tools?: McpToolSummary[] } | undefined;
    if (!result?.tools) {
      throw new McpError("INVALID_RESPONSE", "tools/list returned no tools.");
    }
    return result.tools;
  }

  async callTool<T = unknown>(
    name: string,
    args: Record<string, unknown>,
    options: { retry?: boolean } = {},
  ): Promise<T> {
    await this.initialize();
    const response = await this.send(
      {
        jsonrpc: "2.0",
        id: this.nextId++,
        method: "tools/call",
        params: { name, arguments: args },
      },
      { retry: options.retry ?? false },
    );

    const result = response?.result as
      | {
          structuredContent?: unknown;
          content?: Array<{ type: string; text?: string }>;
          isError?: boolean;
        }
      | undefined;

    if (!result) {
      throw new McpError("INVALID_RESPONSE", `${name} returned no result.`);
    }

    const text = result.content?.find((block) => block.type === "text")?.text;

    if (result.isError) {
      throw new McpError(
        "TOOL_ERROR",
        text?.slice(0, 300) ?? `${name} failed on the Swiggy MCP server.`,
      );
    }

    if (result.structuredContent !== undefined) {
      return result.structuredContent as T;
    }

    if (!text) {
      throw new McpError("INVALID_RESPONSE", `${name} returned no content.`);
    }

    try {
      const parsed = JSON.parse(text) as { data?: unknown } | unknown;
      if (
        parsed &&
        typeof parsed === "object" &&
        "data" in parsed &&
        (parsed as { data?: unknown }).data !== undefined
      ) {
        return (parsed as { data: T }).data;
      }
      return parsed as T;
    } catch {
      throw new McpError(
        "INVALID_RESPONSE",
        `${name} returned text that is not JSON.`,
      );
    }
  }

  private headers(includeProtocol: boolean): HeadersInit {
    const headers: Record<string, string> = {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
    };
    if (this.token) headers.authorization = `Bearer ${this.token}`;
    if (this.sessionId) headers["mcp-session-id"] = this.sessionId;
    if (includeProtocol) headers["mcp-protocol-version"] = MCP_PROTOCOL_VERSION;
    return headers;
  }

  private async send(
    payload: JsonRpcRequest,
    options: { retry: boolean },
  ): Promise<JsonRpcResponse | null> {
    const operation = async (): Promise<JsonRpcResponse | null> => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchImpl(this.endpoint, {
          method: "POST",
          headers: this.headers(payload.id !== undefined),
          body: JSON.stringify(payload),
          signal: controller.signal,
          cache: "no-store",
        });

        const sessionId = response.headers.get("mcp-session-id");
        if (sessionId) this.sessionId = sessionId;

        if (response.status === 202) return null;

        if (!response.ok) {
          const body = await response.text();
          const retryAfterMs = parseRetryAfterMs(
            response.headers.get("retry-after"),
          );
          if (response.status === 401 || response.status === 403) {
            throw new McpError(
              "AUTH_REQUIRED",
              "Swiggy MCP needs a valid OAuth token.",
              { status: response.status },
            );
          }
          if (response.status === 429) {
            throw new McpError(
              "RATE_LIMITED",
              "Swiggy MCP rate limit hit; retrying with backoff.",
              { status: response.status, retryAfterMs },
            );
          }
          if (response.status >= 500) {
            throw new McpError(
              "UNAVAILABLE",
              errorMessageFromBody(body),
              { status: response.status, retryAfterMs },
            );
          }
          throw new McpError(
            "TOOL_ERROR",
            errorMessageFromBody(body),
            { status: response.status },
          );
        }

        const rpc = await readRpcPayload(response, payload.id);
        if (rpc?.error) {
          throw new McpError("TOOL_ERROR", rpc.error.message, {
            status: response.status,
          });
        }
        return rpc;
      } catch (error) {
        if (error instanceof McpError) throw error;
        if (error instanceof Error && error.name === "AbortError") {
          throw new McpError(
            "TIMEOUT",
            `Swiggy MCP ${this.server} timed out after ${this.timeoutMs}ms.`,
          );
        }
        throw new McpError(
          "UNAVAILABLE",
          `Swiggy MCP ${this.server} is unreachable.`,
        );
      } finally {
        clearTimeout(timer);
      }
    };

    if (!options.retry) return operation();
    return withRetry(operation, {
      attempts: this.maxRetries,
      isRetryable: isRetryableMcpError,
      retryAfterMs: (error) =>
        error instanceof McpError ? error.retryAfterMs : undefined,
    });
  }
}
