# PLAN.md — MessPass + Campus Group Orders

**Event:** Swiggy Builders Club hackathon
**Stack:** Next.js (App Router) + TypeScript + Tailwind CSS · NVIDIA NIM · Swiggy MCP · Supabase
**Status:** Planning locked. No feature implementation starts until Phase 1 exits.
**Last updated:** December 2026

---

## 1. Product slice

Two buildable features plus one reserved tab, mounted in a single Swiggy-themed dashboard.

| # | Feature | One-line demo promise | Primary Swiggy surface |
|---|---------|----------------------|------------------------|
| 1 | **MessPass** | Upload a hostel mess menu photo → AI reads it → three "Escape Deals" under ₹120, timed to the worst meal | Food (menus, restaurants, ordering) |
| 2 | **Campus Group Orders** | Discover and join strangers' orders on campus, split delivery automatically, one combined checkout | Instamart + Food |
| 3 | **Reserved** | "Coming Soon" tab, pre-wired into navigation | — |

**North-star demo moment:** a student scans today's mess menu, sees "Soya chunks again?", taps a ₹99 butter-chicken rice bowl, and lands in a live campus group order where three other students have already joined.

---

## 2. Locked decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Framework | Next.js App Router + TypeScript + Tailwind, no `src/` | One deployable, one language, route-level code splitting, server-only secrets |
| Swiggy MCP | Typed adapter + deterministic mocks first; live mode behind one env flag | Unblocks both developers; demo survives MCP/OAuth failure |
| Realtime | Supabase Postgres + Realtime for Feature 2 | Real shared carts, timers, and multi-device demo without building a socket server |
| Student verification | Local **Campus Pass** mirroring Swiggy Student Rewards (email domain + demo OTP, optional ID upload) | MCP exposes no membership/account tool — see §4.1 |
| Repo | `git init` on `main`, then `feat/feature-1` and `feat/feature-2` | True parallel isolation, clean merge checkpoints |
| Plan scope | Build plan + demo script + campus validation + risk register | Judges score the story as much as the code |

### 2.1 Verified platform facts

- Swiggy MCP has **62 tools across 4 servers**: Food 20, Instamart 16, Dineout 11, Scenes 15. Endpoints are `mcp.swiggy.com/{food,im,dineout,scenes}` over Streamable HTTP.
- Auth is **OAuth 2.1 + PKCE** with Dynamic Client Registration. Access tokens last 5 days; refresh tokens roll for 30 days. `http://localhost` redirect URIs are allowed; production HTTPS redirects need allowlisting via `builders@swiggy.in`.
- **Food carts bind to one restaurant.** Switching restaurants flushes the cart. Feature 2 must bind each group order to one restaurant/store.
- Swiggy's **Student Rewards Program** exists (college email OTP or college ID upload, Swiggy One Lite at ₹1/3 months, up to 67% off). It is **not exposed through MCP**; no tool returns membership or student status.
- NIM is OpenAI-compatible at `https://integrate.api.nvidia.com/v1`; use a vision-capable model for menu and ID photos.

---

## 3. Non-goals (explicitly out of scope)

- Real money movement, UPI settlement, or refunds. Payments are simulated and labeled as such.
- Reading or verifying Swiggy Student Rewards membership through MCP.
- Production OAuth allowlisting for a deployed domain (localhost demo is enough).
- Push notifications, PWA install, native apps.
- Multi-campus tenancy, admin dashboards, restaurant partner portals.
- Guaranteed OCR accuracy on arbitrary menu photos; a curated demo fixture is the fallback.
- Scenes and Dineout feature flows (client is wrapped, but unused in Features 1–2).

---

## 4. Assumptions (challenge these before Phase 2)

1. **One demo campus** (configurable, e.g. "Demo Institute of Technology") with a single delivery address; discovery is campus-scoped.
2. **Delivery fee split equally** across paid members; rounding remainder goes to the host. Item subtotals are exact (paise integers). Taxes and platform fees are estimates shown as "at checkout".
3. **Food group orders are restaurant-bound**; Instamart group orders are store-bound. Mixed-store carts are rejected with a clear reason.
4. Demo payments are a mock UPI intent + "Mark as paid" action; no real PII or UPI IDs are collected.
5. Menu photos are English or Hinglish and reasonably legible; the AI returns strict JSON, validated before rendering.
6. **Mock mode is the default** for the stage demo. Live mode is a switch and a rehearsal, not a dependency.
7. Feature 3 stays a placeholder until Phase 3; no scope creep before the demo is rehearsed.

### 4.1 Student verification gap (important)

We **cannot** ask Swiggy MCP "is this user a Student Rewards member." The closest signals are indirect (e.g. student coupons appearing in `fetch_food_coupons`) and must never be treated as proof.

Plan:

- Build `shared/auth/campus.ts` as a **Campus Pass**: approved email domains (`*.edu`, `*.ac.in`), fixed demo OTP, optional college-ID photo read by NIM.
- Label it **"Campus pass (demo)"** everywhere. Do not imply Swiggy partnership or verified Student Rewards status.
- Log the real integration as an open question for Swiggy builders (delegated auth or future membership tool).
- Link to the real Student Rewards page for context, without claiming the user qualifies.

---

## 5. Phase 1 — Shared Core & Swiggy UI Shell

**Goal:** one runnable shell where both routes, both mock adapters, Supabase realtime, and the NIM wrapper are proven end-to-end.
**Branch:** `main` (both developers pair here) · **Suggested duration:** 1 day

### 5.1 Workstream

| Step | Work | Verify |
|------|------|--------|
| 1.0 | `git init -b main`; scaffold Next.js + TS + Tailwind + ESLint at repo root; add `PLAN.md`, `ARCHITECTURE.md`, `.env.example`, `.gitignore`; first commit | `npm run dev` serves `/`; `npm run build` passes |
| 1.1 | Swiggy theme tokens in `app/globals.css` (orange `#FC8019`, off-white `#F8F8F8`, charcoal `#1C1C1C`/`#3D4152`, 16–20px radii, card shadows); `AppShell` with header, campus chip, desktop tabs, mobile bottom nav | Token audit: no raw hex values in feature code; 390px and 1440px screenshots |
| 1.2 | `shared/features/registry.ts` with all three entries stubbed + `/messpass`, `/group-orders`, `/coming-soon` routes via one catch-all | All three tabs navigate; unknown slug shows a friendly 404 |
| 1.3 | `shared/mcp/`: client (JSON-RPC over Streamable HTTP), OAuth PKCE helpers + callback route, typed tool wrappers, deterministic mock adapter, `tools/list` snapshot script | Mock: `search_menu` returns ≥10 dishes; live: `tools/list` matches the reference names; no invented tool names |
| 1.4 | `shared/nim/`: OpenAI-compatible client, vision helper, strict-JSON parser, RPM queue, 429/5xx retry with `Retry-After` + jitter, response cache | Mock menu photo returns schema-valid JSON; forced 429 test retries and succeeds; no key in client bundle |
| 1.5 | Supabase project + `supabase/migrations/0001_init.sql` (campuses, profiles, group_orders, members, items, menu_scans), RLS, realtime publication, seed campus + 4 demo students | Two browser profiles see a row change in under 2s; cross-campus read is denied |
| 1.6 | Shared UI primitives: `Button`, `Card`, `Sheet`, `Timer`, `Avatar`, `Skeleton`, `EmptyState`, `ErrorState`; money/time/hash helpers; campus pass gate | Lighthouse mobile ≥ 90 on the empty shell; a11y labels on all icon buttons |
| 1.7 | **Exit gate**: tag `v0.1-shell`, cut `feat/feature-1` and `feat/feature-2`, freeze shared API | Both feature branches build; mock demo script runs; README handoff posted in chat |

### 5.2 Phase 1 acceptance criteria

- `/`, `/messpass`, `/group-orders`, `/coming-soon` all render inside the shell on mobile and desktop.
- Mock Swiggy adapter and mock NIM mode work with **no API keys** (demo-safe).
- Live NIM call succeeds with a real key; live MCP call succeeds with a valid token (or is explicitly deferred with a recorded blocker).
- Supabase realtime echo test passes from two clients.
- `npm run build`, `npm run lint`, and the smoke test pass on `main`.
- No secret is reachable from browser code (grep the client bundle for `nvapi-`, `service_role`, MCP token prefix).
- Shared contracts are documented in `ARCHITECTURE.md`; no feature code exists yet beyond stubs.

---

## 6. Phase 2 — Parallel feature development

**Branches:** `feat/feature-1` (Dev A) and `feat/feature-2` (Dev B), both cut from `v0.1-shell`.
**Rule:** each developer writes **only** inside `features/<own-feature>/`. No edits to `shared/`, `app/`, `package.json`, or the other feature. Feature folders never import each other.

### 6.1 Feature 1 — MessPass (Dev A)

| Task | Verify |
|------|--------|
| Upload/capture UI: camera + file picker, client-side compression to ≤1600px/1.5MB, preview, retake | Uploading a 6MB photo sends <1.5MB; works on a 390px viewport |
| Server action: image → NIM vision → strict `MessMenu` JSON → zod validation → one repair retry | Valid JSON for 5 fixture photos; invalid output falls back cleanly |
| Mess score heuristic: rate each meal on repeat/cheap-protein/legume/cabbage signals + serving window (2–4 PM, 7–9 PM) | Unit tests cover "soya chunks + cabbage" (low) and "chicken biryani" (high) |
| Escape Deals: query Food (mock/live) for dishes ≤ configured max (₹120), ETA ≤ 20 min, rank by price/rating/ETA/mess score | Exactly 3 deals, all ≤ ₹120, each with restaurant, price, ETA, and a one-line "why now" |
| Results UI: mess verdict banner, three deal cards, "Order with friends" CTA | CTA carries restaurant + dish into `/group-orders/new?storeId=…&itemId=…` |
| History: last scans for the student, cached by image SHA-256 | Re-scanning the same image makes zero NIM calls |
| Failure/demo states: NIM down → curated fixture + "Demo menu" badge; rate-limit toast with retry | Kill the key: flow still completes |

**Feature 1 acceptance:** photo → three deals in ≤8s in demo mode (≤20s live), no unhandled 429, mobile capture works, and the handoff into Feature 2 opens a prefilled order.

### 6.2 Feature 2 — Campus Group Orders (Dev B)

| Task | Verify |
|------|--------|
| Campus Pass gate + profile (display name, campus, verified badge labeled demo) | Non-campus email is rejected; demo OTP signs in; profile persists |
| Create order: vertical (Food/Instamart), store, delivery location, 15/20/30-min timer, estimated fee | Order appears in the campus feed instantly |
| Discovery feed: active orders on the same campus, filter by store, show host, member count, subtotal, time left | A second browser profile finds the order without a link |
| Join/leave + shared cart: add items with qty from the store catalog, snapshot unit price | Two tabs update in <2s; concurrent adds don't lose rows |
| Split calculator: per-member subtotal + equal delivery share, paise integers, remainder to host | Property test: sum of shares === order total for 1–12 members |
| Timer + lock: server-authoritative `closes_at`, client countdown, idempotent lock transition | Once locked, all edits are rejected; refreshing doesn't reopen |
| Mock payment collection: per-member share, "Mark as paid", host sees status | Host cannot place while anyone is unpaid (explicit override is visible) |
| Place combined order via MCP: validate single store, push one cart, place order, record `swiggy_order_id` | Mixed-store attempt is blocked with a clear message; demo order confirms in mock mode |
| Realtime resilience: polling fallback every 3s if the socket drops; reconnect banner | Airplane-mode toggle recovers without a refresh |

**Feature 2 acceptance:** four seeded students combine a ₹450 cart, split delivery exactly, lock on timer, and the host places one combined order; discovery works between strangers; no cross-campus leakage.

### 6.3 Shared-change protocol

Shared API is frozen at `v0.1-shell`. If a feature genuinely needs a shared change:

1. Post the need in the team chat with the smallest possible diff.
2. Open a PR to `main`; both developers approve.
3. Merge to `main`; both feature branches rebase immediately.
4. Never "temporarily" edit shared files inside a feature branch.

**Dependency rule:** all packages are installed in Phase 1. If a new package is unavoidable, it is added once on `main` and both branches rebase before continuing.

### 6.4 Midpoint checkpoint (end of Phase 2, day 1)

- Both feature branches run standalone against mocks.
- Cross-feature deep link works in at least one direction (MessPass → Group Orders).
- Each developer posts a 60-second screen recording to the team chat.
- Any shared contract changes are merged **before** the final feature push.

---

## 7. Phase 3 — Merge, Feature 3, and demo readiness

**Goal:** one `main` that tells the full story, with a rehearsed three-minute demo.

### 7.1 Merge sequence

1. Both developers stop pushing; run lint/build/smoke on each branch.
2. Merge `feat/feature-1` → `main` via PR. Run `npm ci`, build, and smoke. Tag `v0.2-messpass`.
3. Rebase `feat/feature-2` onto `main`; resolve conflicts **only** inside `features/feature-2/` and lockfile.
4. Merge `feat/feature-2` → `main`. Tag `v0.3-group-orders`.
5. Integration pass: MessPass → prefilled group order → join as a second student → lock → pay → place.
6. Fill in `features/feature-3/` as a polished "Coming Soon" teaser (no backend). Flip its registry status in a single reviewed change.
7. Deploy a preview, run the demo script twice, fix only demo-blocking bugs. Tag `v1.0-demo`.

### 7.2 Known conflict surface

| File | Risk | Mitigation |
|------|------|------------|
| `shared/features/registry.ts` | Low | All three entries created in Phase 1; features never edit it |
| `package.json` / lockfile | Medium | Deps fixed in Phase 1; one installer after merge |
| `.env.example` | Low | Append-only, grouped by feature, coordinated in chat |
| `app/` routes | Low | Single catch-all + shell created in Phase 1 |
| Docs | Low | PLAN/ARCH owned by the lead; feature READMEs owned by each dev |

### 7.3 Definition of done

- `npm run build` clean on `main`; all four routes return 200.
- Mock demo runs with the network unplugged except Supabase (or with polling fallback).
- Live demo runs once end-to-end with real NIM + MCP, recorded as backup.
- No secrets in the client bundle, no real PII in seed data.
- Feature 3 tab renders "Coming Soon" inside the same shell.
- Demo script rehearsed twice under three minutes.
- `PLAN.md`/`ARCHITECTURE.md` reflect the shipped state; open questions listed.

---

## 8. Three-minute demo script

| Time | Beat | Proof point |
|------|------|-------------|
| 0:00 | Hook: "₹3,000 mess + ₹2,400 Swiggy every month. The mess is a sunk cost; Swiggy is the escape hatch." | Two numbers on screen |
| 0:20 | Scan today's mess menu with a phone | NIM vision parses the menu live |
| 0:40 | "Soya chunks again?" — three Escape Deals under ₹120 | Price, ETA, restaurant, why-now |
| 1:00 | Tap "Order with friends" on a ₹99 bowl | Prefilled group order appears |
| 1:15 | Second student joins from the campus feed and adds a ₹120 item | Realtime update, no link shared |
| 1:40 | Timer hits zero → cart locks | Edit rejected, split recalculated |
| 1:55 | Each share shown incl. delivery split; mark paid | Exact paise, no rounding drift |
| 2:10 | Host places one combined order | Single Swiggy cart, order ID |
| 2:25 | Impact slide: capture existing spend, off-peak demand, campus wastage data | Survey + mess manager stats |
| 2:45 | Feature 3 tease | Reserved tab, one line |

---

## 9. Campus validation (run this week, before judging)

### 9.1 Survey — 100 students

Ask exactly these, keep it under 90 seconds:

1. How many days per week do you skip the hostel mess? (0 / 1–2 / 3–4 / 5+)
2. What do you spend on Swiggy in a typical month? (<₹500 / ₹500–1,500 / ₹1,500–2,500 / ₹2,500+)
3. Rate today's mess meal (1–5) and name the dish you avoid most.
4. If a ₹99–₹120 alternative appeared at mess time, how likely would you order? (1–5)
5. Would you join a group order with students from your campus to split delivery? (yes / maybe / no)

**Report:** n, skip-rate, median monthly spend, top-three hated dishes, intent score. Use these in the impact slide.

### 9.2 Mess manager interview

- Kg of food wasted per day and per week; cost per kg.
- Which meals have the highest skip rate and why.
- Peak serving windows and headcount.
- Would they publish the menu digitally if it reduced wastage?

**Leverage stat to quote:** "Hostel X wastes N kg of food daily because students order in." Only use a number you actually collected.

### 9.3 Validation targets

- ≥60% skip mess at least twice a week.
- Median Swiggy spend ≥₹1,500/month.
- ≥50% say they'd use a sub-₹120 escape deal.
- A wastage number from the mess manager that is safe to publish.

---

## 10. Risk register

| Risk | Likelihood | Impact | Mitigation | Owner |
|------|-----------|--------|------------|-------|
| NIM 429s / 40 RPM ceiling during demo | High | Medium | 30 RPM queue, `Retry-After` backoff, cache by image hash, mock fallback | Dev A |
| MCP OAuth token expiry or revoked session at showtime | Medium | High | Refresh flow, env-injected demo token, `SWIGGY_MCP_MODE=mock` fallback, rehearsal | Dev B |
| Official MCP is remote, not localhost (AGENTS.md wording) | Medium | Medium | Configurable base URLs; localhost only for OAuth redirect; verify with a live call in Phase 1 | Lead |
| Food cart binds to one restaurant | High | High | Bind group order to one store at creation; validate every item; block mixed carts | Dev B |
| Venue Wi-Fi breaks Supabase realtime | Medium | High | 3s polling fallback, two-tab local demo, mobile hotspot | Dev B |
| Vision misreads a messy menu | High | Low | Strict schema, one repair retry, editable parse, curated demo fixture | Dev A |
| Large photo upload stalls | Medium | Medium | Client compression, 1.5MB cap, timeout + retry | Dev A |
| Merge conflicts between features | Medium | Medium | Folder lock, pre-wired registry, Phase 1 dependency freeze, rebase protocol | Lead |
| Scope creep into Feature 3 | High | Medium | Placeholder only until Phase 3; registry status flip is one line | Lead |
| Payment flow dead-ends on stage | High | Medium | Simulated payments, visible "demo" label, host override, pre-recorded backup | Dev B |
| No sub-₹120 live options near campus | Medium | High | Curated mock set with honest "demo data" badge; widen radius/ETA before widening price | Dev A |
| Countdown drift across devices | Low | Medium | Server `closes_at` in UTC; client countdown is display-only; server locks | Dev B |

---

## 11. Suggested schedule

| Day | Focus | Exit signal |
|-----|-------|-------------|
| Day 1 | Phase 1 pair build + exit gate | `v0.1-shell` tagged, branches cut |
| Day 2 | Phase 2 first half; both features run on mocks | Midpoint recording posted |
| Day 3 | Phase 2 second half; live NIM/MCP pass | Both acceptance checklists green |
| Day 4 | Phase 3 merge, Feature 3, integration | `v0.3-group-orders` on `main` |
| Day 5 | Validation data, demo rehearsal, deploy, buffer | `v1.0-demo`, two clean run-throughs |

Compress to 3 days if needed by cutting history, Dineout/Scenes, and multi-store support — never the demo path.

---

## 12. Deliverables and ownership

| Deliverable | Owner | Location |
|-------------|-------|----------|
| Shared shell, MCP adapter, NIM wrapper, Supabase schema | Both (Phase 1) | `shared/`, `app/`, `supabase/` |
| MessPass | Dev A | `features/feature-1/` |
| Campus Group Orders | Dev B | `features/feature-2/` |
| Coming Soon tab | Lead (Phase 3) | `features/feature-3/` |
| Plan, architecture, env contract | Lead | root |
| Survey + mess manager data | Whoever is on campus | chat / slide |

---

## 13. Open questions

1. Which campus and delivery address is the demo anchored to? (Needed for realistic restaurant/ETA results.)
2. Should delivery be split equally (current default) or proportional to subtotal? Equal is simpler to explain on stage.
3. Is a vision-capable NIM model already enabled on the account? If not, fall back to a text-only demo fixture.
4. Do we want to attempt real Swiggy OAuth for the demo, or ship mock-only and record live as backup?
5. Can the mess manager share a wastage number we are allowed to put on screen?
6. Should the Campus Pass accept ID-card photos via NIM in the demo, or keep email-only to save time?
