#!/usr/bin/env node
/**
 * Greps the built client bundle for server-only secrets. Run after `npm run
 * build`. Also checks literal values when they happen to be present in env.
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const staticDir = path.join(root, ".next", "static");

if (!existsSync(staticDir)) {
  console.error("No .next/static found. Run `npm run build` first.");
  process.exit(2);
}

const patterns = [
  { label: "NVIDIA key prefix", value: "nvapi-" },
  { label: "service_role marker", value: "service_role" },
  { label: "service role env name", value: "SUPABASE_SERVICE_ROLE_KEY" },
  { label: "MCP access token env name", value: "SWIGGY_MCP_ACCESS_TOKEN" },
  { label: "NIM key env name", value: "NVIDIA_API_KEY" },
  { label: "token encryption key env name", value: "SWIGGY_TOKEN_ENCRYPTION_KEY" },
];

const literalSecrets = [
  ["NVIDIA_API_KEY", process.env.NVIDIA_API_KEY],
  ["SUPABASE_SERVICE_ROLE_KEY", process.env.SUPABASE_SERVICE_ROLE_KEY],
  ["SWIGGY_MCP_ACCESS_TOKEN", process.env.SWIGGY_MCP_ACCESS_TOKEN],
].filter(([, value]) => typeof value === "string" && value.length >= 20);

function* walk(directory) {
  for (const entry of readdirSync(directory)) {
    const full = path.join(directory, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) yield* walk(full);
    else yield full;
  }
}

let findings = 0;
let scanned = 0;

for (const file of walk(staticDir)) {
  if (!/\.(js|css|html|json|txt)$/.test(file)) continue;
  const contents = readFileSync(file, "utf8");
  scanned += 1;
  for (const pattern of patterns) {
    if (contents.includes(pattern.value)) {
      findings += 1;
      console.error(
        `FAIL ${pattern.label} (${pattern.value}) found in ${path.relative(root, file)}`,
      );
    }
  }
  for (const [name, value] of literalSecrets) {
    if (contents.includes(value)) {
      findings += 1;
      console.error(`FAIL literal ${name} value found in ${path.relative(root, file)}`);
    }
  }
}

console.log(
  `${findings === 0 ? "PASS" : "FAIL"} scanned ${scanned} client bundle files; ${findings} secret finding(s).`,
);
process.exit(findings === 0 ? 0 : 1);
