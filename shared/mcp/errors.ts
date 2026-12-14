export type McpErrorCode =
  | "AUTH_REQUIRED"
  | "RATE_LIMITED"
  | "TOOL_ERROR"
  | "TIMEOUT"
  | "UNAVAILABLE"
  | "INVALID_RESPONSE";

export class McpError extends Error {
  readonly code: McpErrorCode;
  readonly status?: number;
  readonly retryAfterMs?: number;

  constructor(
    code: McpErrorCode,
    message: string,
    options: { status?: number; retryAfterMs?: number } = {},
  ) {
    super(message);
    this.name = "McpError";
    this.code = code;
    this.status = options.status;
    this.retryAfterMs = options.retryAfterMs;
  }
}

export function isRetryableMcpError(error: unknown): boolean {
  return (
    error instanceof McpError &&
    (error.code === "RATE_LIMITED" ||
      error.code === "TIMEOUT" ||
      error.code === "UNAVAILABLE")
  );
}

export function errorMessageFromBody(body: string): string {
  if (!body.trim()) return "Swiggy MCP returned an empty error response.";
  try {
    const parsed = JSON.parse(body) as {
      error?: string | { message?: string };
      error_description?: string;
      message?: string;
    };
    if (typeof parsed.error === "string") {
      return parsed.error_description ?? parsed.error;
    }
    if (parsed.error && typeof parsed.error === "object") {
      return parsed.error.message ?? "Swiggy MCP tool error.";
    }
    return parsed.message ?? body.slice(0, 240);
  } catch {
    return body.slice(0, 240);
  }
}
