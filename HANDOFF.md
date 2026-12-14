# HANDOFF.md — Developer & Agent Onboarding

**Audience:** the second developer and any coding agent working in this repo.
**Read order:** `AGENTS.md` → this file → `PLAN.md` → `ARCHITECTURE.md`.
If two documents disagree, stop and ask the lead. Do not guess.

---

## 0. Current state (read this first)

**Phase 1 is complete.** The shell was merged to `main` and tagged `v0.1-shell` on 2026-12-14. Evidence, deviations, and command results live in `docs/phase-1-shell.md`.

| Item | State |
|------|-------|
| `main` | Phase 1 shell complete, tag `v0.1-shell` |
| `feat/feature-1` | Cut from `v0.1-shell`; feature stub only |
| `feat/feature-2` | Cut from `v0.1-shell`; feature stub only |
| Next.js scaffold | Present: App Router, TypeScript, Tailwind 4 |
| `shared/` | Present: MCP/NIM adapters, Supabase, Campus Pass, UI shell |
| Feature flows | **Not built** — both entry points are thin stubs |
| Demo mode | Works with **no API keys** (`SWIGGY_MCP_MODE=mock`, `NVIDIA_NIM_MODE=mock`) |

**Feature work can start now.** Dev A runs Prompt A and Dev B runs Prompt B in parallel (§11.2 and §11.3). Prompt 0 is archived.

### 0.1 Known live-integration blockers (do not let these block features)

| Blocker | Effect | Current path |
|---------|--------|--------------|
| No Swiggy OAuth access token | Live MCP calls and live `tools/list` return 401 | Develop against mocks; the live-manifest script is ready |
| No `NVIDIA_API_KEY` | Live NIM calls return 401 | Develop against mock NIM; add the key before live rehearsal |
| Local Realtime auth uses the service JWT | Browser-session realtime auth is limited | RLS is verified separately; demo uses seeded data + polling fallback |

Feature work must not depend on these. Mock mode is the demo default; live mode is a rehearsal switch.

| Role | Owns | Runs |
|------|------|------|
| Shared-core owner (Phase 1 complete) | Approved shared changes only | — (Prompt 0 archived) |
| Dev A | `features/feature-1/` | Prompt A |
| Dev B | `features/feature-2/` | Prompt B |
| Lead | docs, registry status, merges, Feature 3, shared approvals | review + Phase 3 |

Only the lead approves shared-contract changes now. Feature owners never edit `shared/` or `app/`.

---

## 1. Mission recap

- **Feature 1 — MessPass:** upload a mess menu photo → NIM reads it → three Escape Deals under ₹120, timed to bad meals.
- **Feature 2 — Campus Group Orders:** discover strangers' orders on campus, join, share a cart, auto-lock on a timer, split delivery, place one combined Swiggy order.
- **Feature 3:** reserved "Coming Soon" tab. Nobody builds it until Phase 3.

Demo defaults: `SWIGGY_MCP_MODE=mock`, `NVIDIA_NIM_MODE=mock`, seeded campus + four students. Live mode is a switch, not a dependency.

---

## 2. Hard boundaries

| Path | Rule |
|------|------|
| `features/feature-1/**` | Dev A only |
| `features/feature-2/**` | Dev B only |
| `features/feature-3/**` | Lead only, Phase 3 |
| `shared/**` | Shared-core owner during Phase 1; afterwards **frozen** except approved PRs to `main` |
| `app/**` | Shared-core owner during Phase 1; afterwards **frozen** |
| `package.json`, lockfile, root configs | Shared-core owner / lead only |
| `supabase/migrations/0001_init.sql` | Frozen after Phase 1; never edit |
| `AGENTS.md`, `PLAN.md`, `ARCHITECTURE.md`, `HANDOFF.md` | Lead or approved PR |

Additional rules:

1. Never edit the other developer's feature folder.
2. Never import code from another feature folder. Hand off through the URL contract (§4.3).
3. Never call Swiggy MCP or NVIDIA NIM from the browser. Server actions / route handlers only.
4. Never commit `.env.local` or any real token. Demo seeds use fictional students.
5. Never invent MCP tool names or parameters. Inspect `tools/list` or the reference; use the manifest.
6. No real payments, UPI IDs, or student PII. Payments are simulated and labeled.
7. No new dependencies without approval (install time and lockfile conflicts are expensive here).

---

## 3. Shared contract (frozen at `v0.1-shell`)

These are contracts because code outside your feature imports or depends on them. **Do not change them unilaterally.**

| Contract | Frozen detail |
|----------|---------------|
| Routes | `/`, `/messpass`, `/group-orders`, `/coming-soon`; subpaths live under the feature |
| Registry | `shared/features/types.ts` and `registry.ts` shape and entries |
| Cross-feature URL | `/group-orders/new?storeId=&storeName=&itemId=&itemName=&price=` (price in paise) |
| MCP access | Exported server-safe functions in `shared/mcp/tools/*`; no raw JSON-RPC in features |
| NIM access | Exported helpers in `shared/nim/*`; no direct `fetch` to NVIDIA in features |
| Env names | Exactly the keys in `.env.example`; features do not invent new public env names |
| Money | Integer paise everywhere; no floats for prices/shares |
| Time | UTC ISO timestamps; server time is authoritative for locks |
| DB core | `campuses`, `profiles`, `group_orders`, `group_order_members`, `group_order_items`, `menu_scans` column names and `status` enum as merged in `0001_init.sql` |
| Auth | Campus Pass gate in `shared/auth/*`; demo label "Campus pass (demo)" |
| UI | Swiggy tokens in `app/globals.css` and shared primitives; nav labels and order |
| Order state | `OPEN → LOCKED → PLACED → COMPLETED`, plus `CANCELLED` from `OPEN`/`LOCKED` |

### 3.1 If you need a shared change

Do not edit `shared/`, `app/`, or the frozen schema inside your feature branch. Send this, then wait:

```
CONTRACT CHANGE REQUEST
Feature: feature-1 | feature-2
Needed by: <date>
Current contract: <function/table/route/type and current shape>
Proposed change: <smallest possible diff>
Why a feature-local workaround is insufficient: <reason>
Blast radius: <what else must change>
```

The lead opens a PR to `main`, both developers approve, it merges, and **both feature branches rebase immediately**. Only after that may the feature use the new contract.

---

## 4. Feature-local architecture freedom

You are **not** required to mirror the reference structure inside your feature. The architecture in `ARCHITECTURE.md` is a starting shape, not a cage.

### 4.1 You may change without approval (inside your folder only)

- Internal folder layout, component composition, and naming.
- Local state strategy (`useState`, context, a small store) and data-fetching style.
- Your feature's views, sub-navigation, sheets, empty/error states, and responsive layout.
- Ranking heuristics, prompts, fixtures, parsing fallbacks, and caching strategy.
- Additional **additive** database objects prefixed with your feature id, in a **new** migration file:
  - `supabase/migrations/<timestamp>_feature-1_<name>.sql`
  - `supabase/migrations/<timestamp>_feature-2_<name>.sql`
  - Add columns/tables/indexes only; never drop or retype core columns.
- Feature-specific tests and demo data.
- Your feature's `README.md`, including a "Local architecture decisions" table.

### 4.2 You may not change without a contract change request

- Routes, nav labels, registry shape, or cross-feature URL parameters.
- Shared MCP/NIM/auth/UI modules, their exported signatures, or env names.
- Core DB columns, money types, status enum, or `0001_init.sql`.
- The tech stack, Tailwind token system, or secret-handling model.
- Anything that moves a server-only secret toward the browser.
- Another feature's folder or the shared shell.

### 4.3 Rule of thumb

> If it is imported from outside your feature folder, it is a contract.
> If it is only used inside your feature folder, it is yours.

Record every deviation in `features/<id>/README.md`:

| Date | Decision | Why | Contract impact |
|------|----------|-----|-----------------|
| 2026-12-13 | Used a reducer for the cart sheet instead of local `useState` | Complex multi-step state | None |

---

## 5. Branch and PR workflow

### 5.1 Start of every work session

```bash
git fetch origin
git switch feat/feature-1        # or feat/feature-2
git rebase origin/main
npm ci
```

If `origin/main` has moved, rebase before writing code. Never merge `main` into a feature branch casually; rebase keeps history linear.

### 5.2 Commit and push

- Small commits with a scoped prefix: `feat(feature-1): ...`, `fix(feature-2): ...`, `test(feature-1): ...`.
- Push to **your** branch only: `git push origin feat/feature-1`.
- Never force-push `main`. Avoid force-pushing shared branches; if you must after a rebase, announce it first.
- Open a **draft PR** when the first vertical slice runs; keep the description aligned with the acceptance criteria.
- Do not merge your own PR. The lead merges.

### 5.3 Before asking for review

```bash
npm run lint
npm run build
npm test          # or the specific test command added in Phase 1
```

Attach the commands and outcomes to the PR. A green build with a hidden failing test is worse than a red build.

### 5.4 Merge order

1. Feature 1 → `main` (smaller surface), tag `v0.2-messpass`.
2. Feature 2 rebased on `main` → merge, tag `v0.3-group-orders`.
3. Integration pass and Feature 3 placeholder → tag `v1.0-demo`.

Conflicts should only appear in `package.json`/lockfile or `.env.example`. If a conflict appears anywhere else, stop and involve the lead.

---

## 6. Phase 1 exit gate (met at `v0.1-shell`)

Met on 2026-12-14; evidence in `docs/phase-1-shell.md`. Re-check only after an approved shared change. The gate required all of:

- Next.js app runs at `/`; `/messpass`, `/group-orders`, `/coming-soon` render inside the shell.
- Registry has all three entries; Feature 1/2 stubs mount; Feature 3 shows "Coming Soon".
- Mock Swiggy adapter and mock NIM work with **no API keys**.
- Live NIM call and live MCP `tools/list` have been attempted once; blockers are recorded.
- Supabase migration applies; two clients see a realtime change in under 2s; cross-campus reads are denied.
- `npm run lint`, `npm run build`, and smoke tests pass on `main`.
- Client bundle contains no `nvapi-`, `service_role`, or MCP token.
- Tag `v0.1-shell` exists and is pushed.
- A short "shell is ready" note is posted with the tag and any deviations from `ARCHITECTURE.md`.

At the tag: `typecheck`, `lint`, 36 tests, `build`, six-route smoke, secret scan, RLS check, and the two-client realtime check all passed. Live MCP and NIM remain blocked on credentials (§0.1).

Feature owners must verify this gate before running their first prompt. If it fails, they stop and report; they do not scaffold shared code themselves.

---

## 7. Feature 1 brief — MessPass (Dev A)

**Folder:** `features/feature-1/`
**Branch:** `feat/feature-1`
**Read:** `PLAN.md` §6.1, `ARCHITECTURE.md` §5 and §7.

**Must use shared:** Food MCP wrappers for restaurant/menu search, NIM vision helper for menu parsing, registry entry, shared UI primitives, Campus Pass profile.

**Demo path:** photo → parsed menu → mess verdict → three deals ≤ ₹120 → "Order with friends" → prefilled `/group-orders/new?...`.

**Your freedom:** prompt wording, parsing fallback, scoring heuristic, deal ranking, result layout, scan history, local caching. You may add a feature-prefixed migration for scan analytics if it stays additive.

**Do not:** build Dineout/Scenes flows, real payments, a second shell, or edit Feature 2. Do not show more than three primary deals; the constraint is the product.

**Acceptance:** see `PLAN.md` §6.1 — photo to three deals in ≤8s in demo mode, no unhandled 429, mobile capture works, NIM failure falls back to a labeled fixture, handoff URL opens a prefilled order.

---

## 8. Feature 2 brief — Campus Group Orders (Dev B)

**Folder:** `features/feature-2/`
**Branch:** `feat/feature-2`
**Read:** `PLAN.md` §6.2, `ARCHITECTURE.md` §8.

**Must use shared:** Supabase browser/server clients, Campus Pass profile, Instamart/Food MCP wrappers for catalog and final placement, registry entry, shared UI primitives.

**Demo path:** create order → second student discovers it → join and add items → timer locks → split shown → mock payments → host places one combined order.

**Your freedom:** discovery card layout, realtime subscription strategy plus polling fallback, local cart state, payment-mock UX, join/leave flow, additive feature-prefixed tables or RPCs.

**Do not:** allow mixed-store carts (Food cart binds to one restaurant; Instamart to one store), accept real money, or read across campuses. Do not place an order before the lock and payment rules pass.

**Acceptance:** see `PLAN.md` §6.2 — stranger discovery, <2s updates, exact paise split (property test), server-authoritative lock, host-only placement, realtime recovery without refresh.

---

## 9. Reporting contract for agents

Every agent status update ends with these six sections:

1. **Summary** — what changed, in three lines or fewer.
2. **Files** — created/modified paths.
3. **Verification** — commands run and actual results (`pass`/`fail`), not claims.
4. **Contract impact** — `none` or the filled `CONTRACT CHANGE REQUEST` block.
5. **Blockers** — what is stuck and what decision is needed.
6. **Next step** — the single next action.

Stop and ask when:

- You need to edit outside your feature folder.
- You need a new dependency.
- You need a shared contract change.
- The Phase 1 gate is missing or broken.
- Two documents conflict.
- You have failed the same step twice or been blocked for ~30 minutes.

Do not hide a failing test, a mock fallback, or a skipped acceptance criterion. Label demo data honestly.

---

## 10. Definition of done for a feature branch

- The demo path works end-to-end in mock mode without manual database edits.
- Live mode is exercised once, or the blocker is documented.
- Acceptance criteria in `PLAN.md` are checked off in the PR description.
- `npm run lint`, `npm run build`, and tests pass.
- Mobile 390px and desktop 1440px both usable.
- No secrets, no real PII, no cross-feature imports.
- `features/<id>/README.md` has run instructions, fixtures, and local decisions.
- No edits outside the feature folder (except an approved additive migration).
- Draft PR opened with screenshots/GIF of the demo path.

---

## 11. First prompts (copy-paste)

### 11.1 Prompt 0 — Shared-core owner (archived)

**Phase 1 is complete.** Use this only to rebuild the shell from scratch; do not run it against the current repo.

```text
You are the shared-core owner for the SwiggyHack repo.

Read, in order: AGENTS.md, HANDOFF.md, PLAN.md, ARCHITECTURE.md.

Context:
- We are on main. The repo currently has planning docs only: no Next.js app, no shared/.
- Your job is Phase 1 from PLAN.md §5: scaffold the app and shared core.
- Do NOT build the MessPass or Campus Group Orders flows. Only thin feature stubs.
- Mocks are the default. Do not use real secrets or commit .env.local.

Deliver:
1. Next.js App Router + TypeScript + Tailwind at the repo root, with Swiggy theme tokens.
2. AppShell + responsive nav + `/`, `/messpass`, `/group-orders`, `/coming-soon` via the registry/catch-all. All three registry entries exist as stubs.
3. shared/mcp: typed JSON-RPC client, OAuth PKCE helpers + callback, typed tool wrappers, deterministic mocks, and a tools/list manifest. Never invent tool names.
4. shared/nim: OpenAI-compatible vision/text client, RPM queue, 429/5xx retry with Retry-After, strict JSON parsing/repair, mock mode.
5. Supabase: 0001 migration, RLS, realtime publication, seeded campus + 4 fictional students, browser and server clients.
6. Campus Pass auth (clearly labeled demo), shared UI primitives, money/time/hash helpers.
7. Verification: lint, build, mock MCP/NIM smoke, two-client realtime, client-bundle secret grep.

Rules:
- Only you touch shared/, app/, package.json, lockfile, root configs, and 0001_init.sql.
- Keep feature stubs thin. Feature folders own their future code.
- Work in small logical commits on main.
- If an MCP tool name or parameter is uncertain, inspect tools/list or the official docs. Do not guess.
- Stop and ask before adding dependencies beyond the standard scaffold.

When done:
- Commit, tag v0.1-shell, push main and the tag.
- Report with: summary, files, commands + results, deviations from PLAN/ARCHITECTURE, blockers, next step.
```

### 11.2 Prompt A — Feature 1 (MessPass)

```text
You are Dev A, owner of Feature 1 (MessPass) on branch feat/feature-1.

PREFLIGHT
1. Run: git fetch origin && git switch feat/feature-1 && git rebase origin/main
2. Read: AGENTS.md, HANDOFF.md, PLAN.md §6.1, ARCHITECTURE.md §5 and §7, and features/feature-1/README.md if present.
3. Verify shared/features/registry.ts exists and origin/main has tag v0.1-shell.
4. If the gate is missing or broken: STOP and reply "Phase 1 shell is missing. Run Prompt 0 first." Do not scaffold shared code yourself.

SCOPE
- Create/modify files only under features/feature-1/.
- Do not edit shared/, app/, package.json, supabase/migrations/0001_init.sql, or feature-2/feature-3.
- Do not import from another feature folder. Hand off via the URL contract in HANDOFF.md §3.

GOAL
Ship the MessPass vertical slice described in PLAN.md §6.1:
photo upload/capture with client compression → NIM vision parse into strict MessMenu JSON → mess score for the current meal → three Escape Deals at or under ₹120 with ETA ≤ 20 min → "Order with friends" that deep-links to /group-orders/new with store and item params → scan history cached by image hash → labeled fallback fixture when NIM fails.

Defaults:
- SWIGGY_MCP_MODE=mock, NVIDIA_NIM_MODE=mock.
- Live mode must work by env switch, without code changes.
- Use the shared MCP and NIM wrappers; never call those APIs directly.
- Keep to one vision call per scan and at most one text call.

ARCHITECTURE FREEDOM
- You may choose your internal folder layout, components, state strategy, ranking heuristic, prompt wording, and result layout.
- You may add feature-local fixtures, tests, and prompts.
- You may add an additive, feature-prefixed migration (supabase/migrations/<timestamp>_feature-1_*.sql) if truly needed.
- If you need a shared change or a new dependency: STOP and send a CONTRACT CHANGE REQUEST from HANDOFF.md §3.1. Do not work around it by editing shared code.

PROCESS
- Start with a 6-bullet plan and a file list. Then implement in small commits.
- Verify after each slice: lint, build, relevant unit test.
- Test at 390px width.
- Open a draft PR when the mock demo path works. Do not merge.

ACCEPTANCE
- Photo → three deals ≤ ₹120 in ≤8s in demo mode.
- No unhandled 429; retries and fallback are visible.
- NIM failure still completes the flow with a "Demo menu" badge.
- Re-scanning the same image makes zero NIM calls.
- "Order with friends" opens a prefilled group order.
- Mobile capture works.

REPORT
Use the six-section reporting contract in HANDOFF.md §9. Include actual command results, not claims.
```

### 11.3 Prompt B — Feature 2 (Campus Group Orders)

```text
You are Dev B, owner of Feature 2 (Campus Group Orders) on branch feat/feature-2.

PREFLIGHT
1. Run: git fetch origin && git switch feat/feature-2 && git rebase origin/main
2. Read: AGENTS.md, HANDOFF.md, PLAN.md §6.2, ARCHITECTURE.md §8, and features/feature-2/README.md if present.
3. Verify shared/features/registry.ts exists and origin/main has tag v0.1-shell.
4. If the gate is missing or broken: STOP and reply "Phase 1 shell is missing. Run Prompt 0 first." Do not scaffold shared code yourself.

SCOPE
- Create/modify files only under features/feature-2/.
- Do not edit shared/, app/, package.json, supabase/migrations/0001_init.sql, or feature-1/feature-3.
- Do not import from another feature folder. Accept the MessPass handoff only via the URL contract.

GOAL
Ship the campus group ordering vertical slice described in PLAN.md §6.2:
create a Food or Instamart order bound to one store → campus discovery of active orders without sharing a link → join and add items to a shared cart → live subtotals → countdown → server-authoritative lock → equal delivery split with the remainder to the host → mock per-member payment → host places one combined Swiggy order and records the order id.

Rules:
- Food cart binds to one restaurant; Instamart to one store. Reject mixed carts before calling MCP.
- Money is integer paise. The split must sum exactly to items + delivery fee.
- Campus scoping is enforced by RLS, not only by the UI.
- Payments are simulated and labeled. Collect no real UPI IDs or PII.
- Realtime must have a polling fallback; the demo must survive bad Wi-Fi.
- Use shared Supabase, MCP, auth, and UI modules.

ARCHITECTURE FREEDOM
- You may choose your discovery layout, cart state strategy, realtime subscription shape, payment-mock UX, and join/leave flow.
- You may add feature-local tests, fixtures, and additive feature-prefixed tables/RPCs in a new migration.
- If you need a shared contract change or a new dependency: STOP and send a CONTRACT CHANGE REQUEST from HANDOFF.md §3.1. Do not edit shared code.

PROCESS
- Start with a 6-bullet plan and a file list. Then implement in small commits.
- Verify after each slice: lint, build, split property test, realtime check.
- Test with two browser profiles and a 390px viewport.
- Open a draft PR when the mock demo path works. Do not merge.

ACCEPTANCE
- A second profile discovers an order with no shared link.
- Joins and item changes appear in under 2s.
- Timer expiry locks the order; further edits are rejected.
- Split sums exactly; rounding remainder goes to the host.
- Host cannot place with unpaid members without an explicit, visible override.
- Mixed-store items are blocked with a clear explanation.
- Realtime drop recovers via polling without a refresh.

REPORT
Use the six-section reporting contract in HANDOFF.md §9. Include actual command results, not claims.
```

---

## 12. After the first prompt

- Agents must stop at the Phase 1 gate, shared-contract edits, or new dependencies.
- The lead reviews draft PRs against §10 and the relevant `PLAN.md` acceptance list.
- If a feature needs a local architectural deviation, it belongs in that feature's README — not in `shared/`.
- The first integration check is the MessPass → Group Orders handoff URL; run it before Phase 3.
