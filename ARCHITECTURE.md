# ARCHITECTURE.md — Swiggy Campus Dashboard

**Scope:** how MessPass (Feature 1), Campus Group Orders (Feature 2), and the reserved Feature 3 tab live in one Next.js app without merge conflicts, and how Swiggy MCP, NVIDIA NIM, and Supabase move data.

Companion doc: `PLAN.md`. Read §2.1 there for verified platform facts.

---

## 1. Architecture principles

1. **One shell, three isolated feature folders.** Navigation and layout are shared; features are mountable modules.
2. **Folder lock.** A feature branch touches only `features/<id>/`. `shared/` and `app/` are frozen after Phase 1.
3. **No feature-to-feature imports.** Cross-feature handoff happens through URLs, never direct imports.
4. **Secrets stay server-side.** NIM key, MCP tokens, and Supabase service role never reach the browser.
5. **Mock-first.** Every external call has a deterministic mock selected by env, so the demo is reproducible offline.
6. **Server is authoritative for time and money.** Timers use DB timestamps; money uses integer paise.
7. **Tool names are discovered, never guessed.** Phase 1 snapshots `tools/list` into a manifest.

---

## 2. System overview

```
┌────────────────────────────── Browser ───────────────────────────────┐
│  AppShell (shared/ui)       header · campus chip · tabs · bottom nav  │
│                                                                      │
│  /            /messpass          /group-orders        /coming-soon   │
│  dashboard    feature-1          feature-2            feature-3      │
│               (upload, deals)    (feed, cart, timer)  (placeholder)  │
└───────────────┬──────────────────────────┬───────────────────────────┘
                │ server actions           │ Supabase JS (anon + RLS)
                │ (no secrets in client)   │ realtime subscription
┌───────────────▼──────────────────────────▼───────────────────────────┐
│ Next.js server (Node runtime)                                        │
│                                                                      │
│  features/*/server  ──►  shared/mcp   ──►  Swiggy MCP (HTTPS/JSON-RPC)│
│                     ──►  shared/nim   ──►  NVIDIA NIM (OpenAI API)   │
│                     ──►  shared/supabase (service role, privileged)  │
└───────────────┬──────────────────────────┬───────────────────────────┘
                │                          │
┌───────────────▼──────────────┐  ┌────────▼──────────────────────────┐
│ mcp.swiggy.com/food|im|      │  │ Supabase                          │
│ dineout|scenes               │  │ Postgres + Realtime + RLS         │
│ OAuth 2.1 PKCE, 62 tools     │  │ group orders, carts, scans        │
└──────────────────────────────┘  └───────────────────────────────────┘
```

**Why one Next.js app:** no CORS/proxy layer, one deployable, server actions keep credentials server-side, and the two developers only need folder discipline to avoid collisions.

---

## 3. Stack

| Layer | Choice | Notes |
|-------|--------|-------|
| UI | Next.js App Router, React, TypeScript, Tailwind CSS | No `src/` directory; root `app/`, `shared/`, `features/` |
| Runtime | Node.js (server actions + route handlers) | Do not use Edge for MCP/NIM calls; timeouts and SDK compatibility |
| LLM | NVIDIA NIM, OpenAI-compatible `https://integrate.api.nvidia.com/v1` | Vision model for menus/IDs; text model for explanations |
| Commerce | Swiggy MCP Streamable HTTP | Food + Instamart used by features; Dineout/Scenes wrapped but idle |
| Data | Supabase Postgres + Realtime | Anon key in browser with RLS; service role only on server |
| Tests | Vitest (pure logic) + Playwright (two smoke flows) | Keep minimal for hackathon speed |

---

## 4. Folder structure

```
swiggyhack/
├── app/
│   ├── layout.tsx                     # fonts, globals, metadata
│   ├── globals.css                    # Swiggy theme tokens + Tailwind
│   ├── (shell)/
│   │   ├── layout.tsx                 # AppShell: header, tabs, mobile nav
│   │   ├── page.tsx                   # campus dashboard / feature cards
│   │   └── [...slug]/
│   │       └── page.tsx               # mounts a feature from the registry
│   └── api/
│       └── auth/swiggy/callback/route.ts   # OAuth PKCE callback (shared)
├── shared/
│   ├── config/env.ts                  # parsed + validated env (server/client split)
│   ├── features/
│   │   ├── types.ts                   # FeatureDefinition, FeatureModule
│   │   └── registry.ts                # all 3 entries, created once in Phase 1
│   ├── mcp/
│   │   ├── client.ts                  # JSON-RPC transport, auth, timeout
│   │   ├── oauth.ts                   # PKCE, token exchange, refresh
│   │   ├── errors.ts                  # normalized MCP/HTTP errors
│   │   ├── manifest.json              # snapshot of tools/list (no guessed names)
│   │   ├── tools/food.ts              # typed wrappers used by features
│   │   ├── tools/instamart.ts
│   │   ├── tools/dineout.ts
│   │   ├── tools/scenes.ts
│   │   └── mock/                      # deterministic fixtures for every wrapper
│   ├── nim/
│   │   ├── client.ts                  # chat + vision calls
│   │   ├── queue.ts                   # RPM limiter + retry/backoff
│   │   ├── json.ts                    # extract, validate, repair
│   │   └── mock.ts                    # fixture responses
│   ├── supabase/
│   │   ├── browser.ts                 # anon client (client components)
│   │   ├── server.ts                  # service-role client (server only)
│   │   └── types.ts                   # generated DB types
│   ├── auth/
│   │   ├── campus.ts                  # domain allowlist + demo OTP
│   │   └── profile.ts                 # session/profile helpers
│   ├── ui/
│   │   ├── app-shell.tsx
│   │   ├── nav.tsx
│   │   ├── feature-mount.tsx
│   │   └── primitives/                # Button, Card, Sheet, Timer, ...
│   └── lib/
│       ├── money.ts                   # paise math + formatting
│       ├── time.ts                    # UTC timestamps, countdown helpers
│       ├── retry.ts                   # shared backoff primitives
│       └── hash.ts                    # image SHA-256 for caching
├── features/
│   ├── feature-1/                     # MessPass — owned by Dev A
│   │   ├── entry.tsx                  # default export mounted by the shell
│   │   ├── views/                     # upload, results, history
│   │   ├── components/                # deal-card, mess-verdict, ...
│   │   ├── server/                    # analyze-menu, find-deals (server actions)
│   │   ├── lib/                       # mess-score, types
│   │   ├── fixtures/                  # menu photos + parsed JSON
│   │   └── README.md
│   ├── feature-2/                     # Group Orders — owned by Dev B
│   │   ├── entry.tsx
│   │   ├── views/                     # discover, order, join
│   │   ├── components/                # order-card, member-row, split-panel
│   │   ├── server/                    # create, add-item, lock, place
│   │   ├── lib/                       # split, realtime, types
│   │   ├── fixtures/                  # seeded students + orders
│   │   └── README.md
│   └── feature-3/                     # reserved — placeholder until Phase 3
│       ├── entry.tsx                  # "Coming Soon" screen
│       └── README.md
├── supabase/
│   └── migrations/0001_init.sql
├── tests/
│   └── e2e/                           # shell.spec.ts, demo-flow.spec.ts
├── public/
├── PLAN.md
├── ARCHITECTURE.md
├── .env.example
├── .gitignore
├── package.json
├── next.config.ts
├── tsconfig.json
└── postcss.config.mjs
```

---

## 5. Embedding features without merge conflicts

### 5.1 The registry contract

`shared/features/registry.ts` is created once in Phase 1 with **all three** entries already present. It is the only place that knows a feature exists.

```ts
// Shape only — implementation lives in the repo.
export type FeatureStatus = "ready" | "coming-soon";

export interface FeatureModule {
  default: React.ComponentType<{ subpath: string[] }>;
}

export interface FeatureDefinition {
  id: "feature-1" | "feature-2" | "feature-3";
  path: string;                 // "/messpass", "/group-orders", "/coming-soon"
  label: string;                // nav label
  blurb: string;                // dashboard card copy
  accent: "primary" | "mint" | "neutral";
  status: FeatureStatus;
  load: () => Promise<FeatureModule>; // dynamic import → separate bundles
}
```

### 5.2 Mounting

- `app/(shell)/[...slug]/page.tsx` resolves the first slug segment against the registry.
- On a match, it renders `<FeatureMount definition={...} subpath={rest} />`, which lazy-loads the feature module and wraps it in a Suspense skeleton.
- Feature sub-routes (`/messpass/history`, `/group-orders/new`) are handled **inside** the feature's own component tree via `subpath`. No new files in `app/`.
- `/` is the dashboard: cards and nav are generated from the registry, so adding Feature 3 later is a status flip, not a route change.
- Unknown slugs render a shared 404 state, not a crash.

**Trade-offs accepted:** one catch-all instead of per-feature route folders; feature-level metadata is derived from the registry rather than per-route `generateMetadata`. This buys zero `app/` edits during Phase 2, which is the bigger win for this hackathon.

### 5.3 Cross-feature handoff

Features never import each other. MessPass's "Order with friends" navigates to:

```
/group-orders/new?storeId=<id>&storeName=<name>&itemId=<id>&itemName=<name>&price=<paise>
```

Feature 2 parses the query string and prefills its create-order view. The contract is URL-only, so either feature can evolve independently.

### 5.4 Conflict avoidance rules

| Rule | Effect |
|------|--------|
| Registry, shell, MCP, NIM, Supabase schema built in Phase 1 | No shared edits in Phase 2 |
| Branch touches only `features/<own>/` | Disjoint diffs |
| Dependencies installed in Phase 1 | No `package.json`/lockfile races |
| `.env.example` append-only by section | Trivial conflicts |
| Shared change needs a PR to `main` + approval + rebase | Deliberate, not accidental |
| No cross-feature imports | Deleting a feature can't break the other |

**Merge order:** Feature 1 first (smaller surface), then Feature 2 rebased on top, then the Feature 3 placeholder.

---

## 6. Swiggy MCP integration

### 6.1 Transport and auth

- Protocol: MCP over **Streamable HTTP**, JSON-RPC 2.0.
- Endpoints (configurable): `https://mcp.swiggy.com/food`, `/im`, `/dineout`, `/scenes`.
- Auth: **OAuth 2.1 + PKCE** with Dynamic Client Registration. Access token ~5 days; refresh token rotates for 30 days.
- Redirect URI: `http://localhost:3000/api/auth/swiggy/callback` for local; production HTTPS must be allowlisted by Swiggy.
- Tokens live server-side only: encrypted HTTP-only cookie or a protected `swiggy_sessions` row. Never in `localStorage`, never in logs.

> AGENTS.md says MCP runs "on localhost". The official docs serve MCP remotely and allow `localhost` only as the OAuth redirect. Base URLs are env-configurable so a local proxy still works if the team has one.

### 6.2 Adapter layers

```
features/*/server  →  shared/mcp/tools/food.ts       (typed intent)
                   →  shared/mcp/client.ts           (JSON-RPC, auth, timeout)
                   →  SWIGGY_MCP_MODE
                        ├── mock  → shared/mcp/mock/*.ts  (fixtures)
                        └── live  → mcp.swiggy.com/*
```

- Wrappers expose **intents**, not raw tools: `searchDishesNear(campus, { maxPrice, maxEta })`, `getStoreMenu(storeId)`, `updateCart(...)`, `placeOrder(...)`.
- `manifest.json` is generated from `tools/list` in Phase 1. Wrappers reference only tools present in the manifest; no invented names or parameters.
- Normalized errors: `AUTH_REQUIRED`, `RATE_LIMITED`, `TOOL_ERROR`, `TIMEOUT`, `UNAVAILABLE`. Features render friendly states, never raw JSON-RPC.
- **Mock mode is default** (`SWIGGY_MCP_MODE=mock`). Live mode requires a token and is exercised in rehearsal, not assumed on stage.

### 6.3 Tool usage by feature

| Feature | Primary tools | Notes |
|---------|---------------|-------|
| MessPass | `search_restaurants`, `get_restaurant_menu`, `search_menu`, `get_addresses` | Filter by price/ETA; cache menus for the session |
| Group Orders (Food) | `search_restaurants`, `get_restaurant_menu`, `update_food_cart`, `get_food_cart`, `place_food_order`, `get_food_delivery_status` | **One restaurant per cart**; validate before adding |
| Group Orders (Instamart) | `search_products`, `update_cart`, `get_cart`, `checkout`, `track_order` | One store per order |
| Future (Feature 3) | Dineout/Scenes wrappers | Wrapped, unused now |

### 6.4 Rate limits and cart semantics

- Treat `429` as normal: honor `Retry-After`, then exponential backoff with jitter (1s/2s/4s), max 3 attempts.
- Cache read-only MCP results (menus, store info) for the session to cut calls.
- Food cart binds to one restaurant; changing restaurant flushes the cart. Feature 2 detects this **before** mutating and blocks mixed-store items with an explanatory dialog.
- Group ordering is a **shadow cart in Supabase**; the real Swiggy cart is written once, by the host, at placement time.

---

## 7. NVIDIA NIM integration

### 7.1 Flow

```
photo (browser)
  → compressed to ≤1600px / ≤1.5MB
  → server action (feature-1/server/analyze-menu.ts)
  → shared/nim/vision.ts  → POST /chat/completions (image_url data URI)
  → strict JSON → zod validate → repair retry (once) → normalized MessMenu
  → feature-1/lib/mess-score.ts → deals query (MCP) → ranked cards
```

### 7.2 Guardrails

- **One vision call per scan**, at most one text call for explanations. Cache by image SHA-256 so re-scans cost nothing.
- Queue capped at **30 RPM** (under the 40 RPM limit), max 2 concurrent, 45s timeout.
- Retry only `429`, `5xx`, and timeouts; honor `Retry-After`; jitter; max 3 attempts.
- Response must validate against the `MessMenu` schema before it reaches UI. On failure: one repair prompt, then a **curated demo fixture** with a visible "Demo menu" badge.
- Prompts are versioned in `features/feature-1/lib/` and include the exact JSON schema and "no prose outside JSON".
- No API key or raw prompt with user PII leaves the server.

### 7.3 Model configuration

| Variable | Purpose |
|----------|---------|
| `NVIDIA_NIM_BASE_URL` | `https://integrate.api.nvidia.com/v1` |
| `NVIDIA_NIM_VISION_MODEL` | Menu/ID image understanding |
| `NVIDIA_NIM_TEXT_MODEL` | Why-now copy, ranking explanations |
| `NVIDIA_NIM_MAX_RPM` | Queue ceiling (default 30) |

Model IDs are env-driven so a fallback model can be swapped without a code change.

---

## 8. Supabase data model

### 8.1 Tables

| Table | Key columns | Notes |
|-------|-------------|-------|
| `campuses` | `id`, `name`, `slug`, `email_domains[]`, `address`, `lat`, `lng` | One seeded demo campus |
| `profiles` | `id` → `auth.users`, `campus_id`, `display_name`, `college_email`, `verified_at`, `role` | Campus Pass; label demo |
| `group_orders` | `id`, `campus_id`, `host_id`, `vertical` (`food`/`instamart`), `store_id`, `store_name`, `delivery_location`, `delivery_fee_paise`, `status`, `closes_at`, `locked_at`, `placed_at`, `swiggy_order_id` | Discovery reads by campus + status |
| `group_order_members` | `order_id`, `user_id`, `joined_at`, `paid_at`, `payment_ref`, `share_paise` | PK `(order_id, user_id)` |
| `group_order_items` | `id`, `order_id`, `user_id`, `catalog_item_id`, `name`, `unit_price_paise`, `qty`, `image_url` | Price snapshot at add time |
| `menu_scans` | `id`, `user_id`, `image_sha256`, `parsed_json`, `mess_score`, `created_at` | Cache + history; optional |

All money is **integer paise**. All timestamps are **UTC ISO**. `status` is a checked enum, not free text.

### 8.2 Order state machine

```
OPEN ──timer / host──► LOCKED ──all paid──► PLACED ──► COMPLETED
  │                        │
  └──host cancel──► CANCELLED ◄──host cancel──┘
```

- `OPEN`: join, add, remove. Split recalculates on every membership/subtotal change.
- `LOCKED`: no membership or item mutations. Split frozen.
- `PLACED`: host wrote one combined Swiggy cart and placed the order; `swiggy_order_id` recorded.
- Transitions are **server actions** using the service role, with idempotency checks (`UPDATE … WHERE status = 'OPEN'`).
- The countdown is display-only; `closes_at` in Postgres is the truth. Any read path or the host's client triggers the lock once expired.

### 8.3 Split algorithm

```
subtotal_i   = Σ (unit_price_paise × qty) for member i
fee_share    = floor(delivery_fee_paise / n)
remainder    = delivery_fee_paise − fee_share × n   → host
share_i      = subtotal_i + fee_share + (remainder if i is host else 0)
```

- `n` = paid members at lock.
- Invariant tested: `Σ share_i === Σ subtotal_i + delivery_fee_paise`.
- Taxes/platform fees are Swiggy-side and shown only as "estimated at checkout".

### 8.4 RLS and realtime

- Browser uses the **anon key**; RLS allows reading active orders only for the user's campus, inserting own items, and updating own membership.
- Only the host may update order metadata; only server actions may transition `status` or write `swiggy_order_id`.
- Realtime publication on `group_orders`, `group_order_members`, `group_order_items`; subscriptions filtered by `campus_id` or `order_id`.
- Fallback: if the socket drops, poll every 3s and show a reconnect banner. The demo must survive bad Wi-Fi.

---

## 9. Authentication and Campus Pass

- Supabase Auth provides the session (anonymous or email OTP depending on setup).
- `shared/auth/campus.ts` enforces a domain allowlist (`edu`, `ac.in`) and a **fixed demo OTP**; `verified_at` is stored on the profile.
- Optional ID-card path: upload → NIM vision extracts college name/ID number → manual confirm. This verifies a **campus pass**, not Swiggy Student Rewards.
- UI copy is explicit: **"Campus pass (demo)"**. Never "Swiggy Student verified".
- No real student PII is stored for the demo; seeded users are fictional.

### 9.1 Why not Swiggy Student Rewards?

Verified against the MCP reference: the 62 tools cover addresses, catalog, cart, orders, payments, and support. None returns account, membership, or student status. `fetch_food_coupons` may surface student offers, but that is a hint, not verification.

Options for later:

1. Ask Swiggy builders whether delegated auth can expose membership claims.
2. Add a manual "link Student Rewards" flow outside MCP, with Swiggy's approval.
3. Keep the Campus Pass as a product-level gate independent of Swiggy membership.

---

## 10. Failure modes and demo resilience

| Failure | User sees | System behavior |
|---------|-----------|-----------------|
| NIM 429/timeout | "Menu read is taking longer" + retry | Queue retries, then curated fixture with "Demo menu" badge |
| Invalid JSON from NIM | No error wall | One repair call, then fixture |
| MCP 401 | "Reconnect Swiggy" | Refresh token, then re-auth; mock fallback in demo mode |
| MCP 429 | Subtle "retrying" chip | Backoff with jitter, cached results |
| MCP unavailable | Deals from demo set, clearly labeled | Adapter falls back only when `SWIGGY_MCP_MODE=mock`; live failures surface honestly |
| Supabase socket drop | Reconnect banner | Polling fallback every 3s |
| Timer expires mid-edit | "Cart locked" sheet | Server rejects mutation; split freezes |
| Mixed-store item | Inline explanation | Block before MCP call, offer switch-store action |
| Host unpaid members | "Waiting on 2 people" | Place button disabled; override requires explicit confirm |
| Image too large | Inline compression notice | Client downscales before upload |

**Demo mode defaults:** `SWIGGY_MCP_MODE=mock`, `NVIDIA_NIM_MODE=mock`, `NEXT_PUBLIC_DEMO_MODE=true`, seeded campus + 4 users + 3 orders. One env change switches to live for rehearsal.

---

## 11. Security checklist

- Service role key, NIM key, MCP tokens: server-only env, never `NEXT_PUBLIC_`.
- OAuth tokens encrypted at rest; redacted in logs; `Authorization` built in code, env holds the raw token only.
- Validate uploads by MIME sniff + size + decode; reject non-images.
- RLS on every table; campus scoping enforced in policies, not just UI.
- Server actions validate all input with zod; never trust client prices — re-fetch catalog price when placing.
- Basic per-user in-memory rate limit on scan/place actions.
- No real PII in seeds; payments simulated and labeled.
- `npm audit` and a client-bundle secret grep before deploy.

---

## 12. Deployment and environments

| Piece | Local | Deploy |
|-------|-------|--------|
| App | `next dev` on `:3000` | Vercel, Node runtime |
| Supabase | Hosted project (shared) or local CLI | Hosted project |
| MCP redirect | `http://localhost:3000/api/auth/swiggy/callback` | HTTPS URL, allowlisted by Swiggy |
| NIM | Real key in `.env.local` | Vercel env vars (server-only) |

Localhost is the safest demo target because the MCP redirect URI is already allowed. A deployed preview is a bonus and requires an allowlist request.

---

## 13. Observability

- Structured server logs: `requestId`, `feature`, `tool`, `latencyMs`, `attempt`, `outcome`. Never log tokens, keys, or raw images.
- In-app debug strip behind `?debug=1` (demo only): MCP mode, NIM mode, last latency, retry count.
- Optional `app/api/health/route.ts` for a pre-demo smoke check (env presence + Supabase ping + NIM ping).

---

## 14. Open questions

1. Campus/address for realistic MCP results.
2. Equal vs proportional delivery split (equal is the default).
3. Which NIM vision model is enabled on the account.
4. Whether live Swiggy OAuth is attempted on stage or only in rehearsal.
5. Whether Feature 2 should support Food only, Instamart only, or both at launch (both adds a checkout branch).
6. Whether campus verification should include the NIM ID-card path or stay email-only.

---

## 15. Sources

- Swiggy MCP reference: <https://mcp.swiggy.com/builders/docs/reference>
- Swiggy MCP auth (OAuth 2.1 + PKCE): <https://mcp.swiggy.com/builders/docs/start/authenticate>
- Swiggy Food tools: <https://mcp.swiggy.com/builders/docs/reference/food>
- Swiggy Student Rewards: <https://blog.swiggy.com/swiggy-catalyst/sign-up-for-the-swiggy-student-rewards-program-with-your-college-id-card-now>
