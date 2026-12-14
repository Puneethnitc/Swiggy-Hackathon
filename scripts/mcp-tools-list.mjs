#!/usr/bin/env node
/**
 * Live Swiggy MCP tools/list snapshot.
 *
 * Requires SWIGGY_MCP_MODE=live and a valid SWIGGY_MCP_ACCESS_TOKEN (raw JWT,
 * no "Bearer"). Without a token this exits 2 with the recorded blocker instead
 * of inventing tool names.
 */
import { writeFileSync } from "node:fs";

const PROTOCOL_VERSION = "2025-06-18";
const servers = [
  ["food", process.env.SWIGGY_MCP_FOOD_URL ?? "https://mcp.swiggy.com/food"],
  ["instamart", process.env.SWIGGY_MCP_INSTAMART_URL ?? "https://mcp.swiggy.com/im"],
  ["dineout", process.env.SWIGGY_MCP_DINEOUT_URL ?? "https://mcp.swiggy.com/dineout"],
  ["scenes", process.env.SWIGGY_MCP_SCENES_URL ?? "https://mcp.swiggy.com/scenes"],
];

const token = process.env.SWIGGY_MCP_ACCESS_TOKEN?.trim();
if (!token) {
  console.error(
    "BLOCKED: SWIGGY_MCP_ACCESS_TOKEN is empty. Live tools/list returns HTTP 401 without OAuth. " +
      "Set a token from the OAuth flow, then re-run `npm run mcp:manifest`.",
  );
  process.exit(2);
}

async function parseRpc(response, id) {
  const text = await response.text();
  const contentType = response.headers.get("content-type") ?? "";
  const candidates = [];
  if (contentType.includes("text/event-stream")) {
    for (const line of text.split(/\r?\n/)) {
      if (line.startsWith("data:")) {
        const data = line.slice(5).trim();
        if (data && data !== "[DONE]") candidates.push(data);
      }
    }
  } else {
    candidates.push(text);
  }
  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      const messages = Array.isArray(parsed) ? parsed : [parsed];
      const match = messages.find((message) => message.id === id);
      if (match) return match;
    } catch {
      // keep scanning
    }
  }
  throw new Error("No JSON-RPC response in MCP payload.");
}

async function rpc(endpoint, sessionId, payload) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      authorization: `Bearer ${token}`,
      ...(sessionId ? { "mcp-session-id": sessionId } : {}),
      ...(payload.id !== undefined
        ? { "mcp-protocol-version": PROTOCOL_VERSION }
        : {}),
    },
    body: JSON.stringify(payload),
  });
  const nextSession = response.headers.get("mcp-session-id") ?? sessionId;
  if (response.status === 401 || response.status === 403) {
    throw new Error(`HTTP ${response.status}: token rejected`);
  }
  if (!response.ok && response.status !== 202) {
    throw new Error(`HTTP ${response.status}: ${await response.text()}`);
  }
  if (payload.id === undefined || response.status === 202) {
    return { message: null, sessionId: nextSession };
  }
  return {
    message: await parseRpc(response, payload.id),
    sessionId: nextSession,
  };
}

const out = {
  generatedAt: new Date().toISOString(),
  protocolVersion: PROTOCOL_VERSION,
  source: "live tools/list",
  servers: {},
};

let failed = false;
for (const [name, endpoint] of servers) {
  try {
    let sessionId;
    ({ sessionId } = await rpc(endpoint, sessionId, {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: {},
        clientInfo: { name: "swiggyhack-phase1", version: "0.1.0" },
      },
    }));
    ({ sessionId } = await rpc(endpoint, sessionId, {
      jsonrpc: "2.0",
      method: "notifications/initialized",
    }));
    const { message } = await rpc(endpoint, sessionId, {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list",
    });
    const tools = message?.result?.tools ?? [];
    out.servers[name] = {
      endpoint,
      toolCount: tools.length,
      tools: tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    };
    console.log(`PASS ${name}: ${tools.length} tools`);
  } catch (error) {
    failed = true;
    console.error(
      `FAIL ${name}: ${error instanceof Error ? error.message : error}`,
    );
  }
}

if (failed) {
  console.error("Manifest not written; fix the blockers above.");
  process.exit(1);
}

writeFileSync(
  "shared/mcp/manifest.json",
  `${JSON.stringify(out, null, 2)}\n`,
  "utf8",
);
console.log("Wrote shared/mcp/manifest.json from live tools/list.");
