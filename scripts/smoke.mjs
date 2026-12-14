#!/usr/bin/env node
/**
 * Post-build smoke check: starts `next start` on a spare port and verifies the
 * four shell routes, the health endpoint, and a friendly 404.
 */
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const PORT = Number(process.env.SMOKE_PORT ?? 3100);
const BASE = `http://127.0.0.1:${PORT}`;

const child = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)],
  { stdio: ["ignore", "pipe", "pipe"], env: process.env },
);

let serverLog = "";
child.stdout.on("data", (chunk) => {
  serverLog += chunk.toString();
});
child.stderr.on("data", (chunk) => {
  serverLog += chunk.toString();
});

async function waitForServer(timeoutMs = 45_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${BASE}/api/health`);
      if (response.ok) return;
    } catch {
      // Not up yet.
    }
    await delay(500);
  }
  throw new Error(`Next.js did not start in ${timeoutMs}ms.\n${serverLog}`);
}

const checks = [
  { path: "/", status: 200, contains: "Feature modules" },
  { path: "/messpass", status: 200, contains: "MessPass" },
  { path: "/group-orders", status: 200, contains: "Group Orders" },
  { path: "/coming-soon", status: 200, contains: "Coming Soon" },
  { path: "/api/health", status: 200, contains: '"ok":true' },
  { path: "/definitely-not-a-route", status: 404, contains: "not here" },
];

let failed = false;

try {
  await waitForServer();
  for (const check of checks) {
    const response = await fetch(`${BASE}${check.path}`, {
      redirect: "manual",
    });
    const body = await response.text();
    const statusOk = response.status === check.status;
    const bodyOk = body.includes(check.contains);
    const ok = statusOk && bodyOk;
    failed ||= !ok;
    console.log(
      `${ok ? "PASS" : "FAIL"} ${check.path} → ${response.status} (expected ${check.status})`,
    );
    if (!ok) {
      console.log(`  expected body to contain: ${check.contains}`);
    }
  }
} catch (error) {
  failed = true;
  console.error(error instanceof Error ? error.message : error);
} finally {
  child.kill("SIGTERM");
}

process.exit(failed ? 1 : 0);
