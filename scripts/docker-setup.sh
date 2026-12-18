#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

for command in docker node npm npx; do
  if ! command -v "$command" >/dev/null 2>&1; then
    echo "Missing required command: $command" >&2
    exit 1
  fi
done

docker info >/dev/null
docker compose version >/dev/null

if [ ! -f .env.local ]; then
  cp .env.example .env.local
  # NutriMate is live-only. The key is filled separately; never invent one.
  node <<'NODE'
const fs = require('node:fs');
let env = fs.readFileSync('.env.local', 'utf8');
env = env
  .replace(/^SWIGGY_MCP_MODE=.*$/m, 'SWIGGY_MCP_MODE=live')
  .replace(/^NVIDIA_NIM_MODE=.*$/m, 'NVIDIA_NIM_MODE=live');
fs.writeFileSync('.env.local', env);
NODE
fi

if [ "${SKIP_SUPABASE_LOCAL:-0}" != "1" ]; then
  echo "Starting local Supabase..."
  npx supabase start

  STATUS_JSON="$(npx supabase status -o json)"
  STATUS_JSON="$STATUS_JSON" node <<'NODE'
const fs = require('node:fs');
const crypto = require('node:crypto');
const status = JSON.parse(process.env.STATUS_JSON);
let env = fs.readFileSync('.env.local', 'utf8');

function current(key) {
  const match = env.match(new RegExp(`^${key}=(.*)$`, 'm'));
  return match ? match[1].trim() : undefined;
}
function fillIfEmpty(key, value) {
  const existing = current(key);
  if (existing === undefined) {
    env += `\n${key}=${value}`;
  } else if (existing === '') {
    env = env.replace(new RegExp(`^${key}=.*$`, 'm'), `${key}=${value}`);
  }
}

fillIfEmpty('NEXT_PUBLIC_SUPABASE_URL', status.API_URL);
fillIfEmpty('NEXT_PUBLIC_SUPABASE_ANON_KEY', status.ANON_KEY);
fillIfEmpty('SUPABASE_SERVICE_ROLE_KEY', status.SERVICE_ROLE_KEY);
fillIfEmpty('CAMPUS_PASS_COOKIE_SECRET', crypto.randomBytes(32).toString('base64'));
fillIfEmpty('SWIGGY_TOKEN_ENCRYPTION_KEY', crypto.randomBytes(32).toString('base64'));
fs.writeFileSync('.env.local', env);
NODE

  echo "Applying pending migrations and the idempotent campus seed..."
  npx supabase migration up --include-all
  npx supabase db query --file supabase/seed.sql
fi

# Docker cannot reach the host's 127.0.0.1. Keep the public browser URL
# unchanged, but give server-side code a host-gateway override.
node <<'NODE'
const fs = require('node:fs');
const env = fs.readFileSync('.env.local', 'utf8');
const match = env.match(/^NEXT_PUBLIC_SUPABASE_URL=(.*)$/m);
const publicUrl = match ? match[1].trim() : '';
const lines = [];

if (/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/.test(publicUrl)) {
  const serverUrl = publicUrl.replace(
    /^https?:\/\/(127\.0\.0\.1|localhost)/,
    (prefix) => `${prefix.replace(/127\.0\.0\.1|localhost/, 'host.docker.internal')}`,
  );
  lines.push(`SUPABASE_SERVER_URL=${serverUrl}`);
}

// If the key is exported in the shell but blank in .env.local, preserve it
// without printing it. .env.docker is gitignored.
const keyMatch = env.match(/^NVIDIA_API_KEY=(.*)$/m);
if ((!keyMatch || !keyMatch[1].trim()) && process.env.NVIDIA_API_KEY) {
  lines.push(`NVIDIA_API_KEY=${process.env.NVIDIA_API_KEY}`);
}
fs.writeFileSync('.env.docker', lines.length ? `${lines.join('\n')}\n` : '');
NODE

NEXT_PUBLIC_SUPABASE_URL="$(node -e 'const fs=require("node:fs");const s=fs.readFileSync(".env.local","utf8");const m=s.match(/^NEXT_PUBLIC_SUPABASE_URL=(.*)$/m);process.stdout.write(m?m[1].trim():"")')"
NEXT_PUBLIC_SUPABASE_ANON_KEY="$(node -e 'const fs=require("node:fs");const s=fs.readFileSync(".env.local","utf8");const m=s.match(/^NEXT_PUBLIC_SUPABASE_ANON_KEY=(.*)$/m);process.stdout.write(m?m[1].trim():"")')"
export NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_ANON_KEY

echo "Building and starting the app container..."
docker compose up --build -d

echo
echo "App:       http://localhost:3000"
echo "NutriMate: http://localhost:3000/nutrimate"
echo "Health:    http://localhost:3000/api/health"
echo "Logs:      docker compose logs -f app"
echo "Stop app:  docker compose down"

if ! grep -q '^NVIDIA_API_KEY=.' .env.local && [ -z "${NVIDIA_API_KEY:-}" ]; then
  echo
  echo "NutriMate still needs a real NVIDIA_API_KEY in .env.local."
  echo "Set it and rerun: bash scripts/docker-setup.sh"
fi
