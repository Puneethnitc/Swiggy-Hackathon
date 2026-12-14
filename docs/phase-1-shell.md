# Phase 1 — shell is ready (`v0.1-shell`)

Shared core for the Swiggy Campus hackathon demo. Phase 1 only: no MessPass or
Campus Group Orders flow has been built yet — both feature folders contain thin
stubs that the shared shell mounts.

## What works

- Next.js 16 App Router + TypeScript + Tailwind 4 shell with Swiggy theme tokens.
- `/`, `/messpass`, `/group-orders`, `/coming-soon` inside one `AppShell` with
  desktop tabs and a mobile bottom nav.
- Shared feature registry (three frozen entries) and one catch-all route that
  dynamically mounts the right feature module. Unknown slugs render `not-found`.
- `shared/mcp`: JSON-RPC Streamable HTTP client, OAuth 2.1 PKCE/DCR helpers,
  callback route, encrypted token/state cookies, typed Food/Instamart/Dineout/
  Scenes wrappers, deterministic mock transport, and a 62-tool manifest sourced
  from the official Swiggy reference docs.
- `shared/nim`: OpenAI-compatible text/vision client, RPM + concurrency queue,
  429/5xx retry with `Retry-After` and jitter, response cache, strict Zod JSON
  parsing with one repair call, deterministic mock mode.
- Supabase: `0001_init.sql` (campuses, profiles, group_orders,
  group_order_members, group_order_items, menu_scans), campus-scoped RLS,
  realtime publication, generated TypeScript types, browser/server clients,
  seeded campus + four fictional students.
- Campus Pass demo gate: signed, HTTP-only cookie; clearly labeled as a local
  demo, not Swiggy Student Rewards verification.
- Shared primitives: Button, Card, Sheet, Timer, Avatar, Skeleton, EmptyState,
  ErrorState; integer-paise money math with exact split invariant; time/hash
  helpers.

## Verification

Run from the repo root. Local Supabase must be up (`npx supabase start`).

| Command | Result |
| --- | --- |
| `npm run typecheck` | pass |
| `npm run lint` | pass |
| `npm test` | 10 files, 36 tests pass |
| `npm run build` | pass |
| `npm run smoke` | all six routes pass after `next build` |
| `npm run secrets:check` | 15 client bundle files scanned, 0 findings |
| `psql "$DB_URL" -f scripts/rls-check.sql` | pass: 1 visible order, 0 cross-campus rows |
| `node --env-file=.env.local scripts/supabase-realtime-check.mjs` | pass: 2/2 clients, worst 1411 ms (< 2000 ms) |
| `npm run mcp:manifest` | blocked: no OAuth token (see below) |

Live probes on 2026-12-14:

- Swiggy MCP `initialize` at `https://mcp.swiggy.com/food` → HTTP 401
  `{"error":"invalid_token","error_description":"Authentication required"}`.
  The manifest was therefore generated from the official reference docs, and
  `scripts/mcp-tools-list.mjs` is ready to replace it from live `tools/list` once
  an OAuth token exists.
- NVIDIA NIM without a key → HTTP 401 `Unauthorized access` for currently
  available models. Older models named in early docs
  (`meta/llama-3.3-70b-instruct`, `meta/llama-3.2-90b-vision-instruct`) return
  HTTP 410 end-of-life. Defaults were updated to
  `z-ai/glm-5.3-flash` (text) and
  `nvidia/nemotron-3.5-super-vl-120b-a12b` (vision); both are env-overridable.

## Deviations

- **Campus Pass** is a signed demo cookie, not Swiggy Student Rewards
  verification. The UI says so.
- **MCP manifest** comes from official docs because live `tools/list` requires
  OAuth. Tool names are not invented; the live script rewrites the manifest when
  a token is available.
- **Realtime check** authenticates both sockets with the local service JWT. The
  local GoTrue container mints ES256 user tokens that this Realtime build
  rejects as malformed. Campus RLS is asserted separately by
  `scripts/rls-check.sql`, so the two properties are still covered.
- **Supabase local config** disables Studio, Storage, Edge Runtime, and
  Analytics containers to keep the stack light for the demo. Database, Auth,
  REST, and Realtime stay enabled.
- **Seeded auth users** set GoTrue's token columns to `''`; NULL values make
  password login fail with `converting NULL to string is unsupported`.
- **Lighthouse/Playwright** were not run in Phase 1 (no browser download).
  Verification uses Vitest plus an HTTP smoke script; the shell is responsive
  by CSS but has not been screenshot-audited in this step.
- **Dependencies added** beyond the scaffold: `zod` (shared schema validation),
  `@supabase/supabase-js` (required by the architecture), and `vitest`
  (tests). `@types/node` was raised to `^22` for Vitest 5.

## Blockers before a live demo

1. Swiggy OAuth client credentials + a valid access token. Then run
   `SWIGGY_MCP_MODE=live npm run mcp:manifest` and verify the wrappers.
2. `NVIDIA_API_KEY` for live NIM. Mock mode needs no key and is the default.
3. Push access for `main` and the `v0.1-shell` tag (commit/tag are local).

## Next step

Feature owners cut `feat/feature-1` and `feat/feature-2` from `v0.1-shell` and
build only inside their own feature folder. Shared contracts are frozen unless
the lead approves a change.
