# Swiggy Campus

Built for the **Swiggy Food for Thought 2.0** hackathon, **Swiggy Campus** brings two student-first workflows onto one dashboard powered by **Swiggy MCP**, **NVIDIA NIM**, and **Supabase**:

1. **Campus Group Orders (`/group-orders`)** — shared Food & Instamart carts with automatic delivery-fee splitting.
2. **Nutri (`/nutri`)** — AI meal coach that tracks macros, daily spend, and recommends live Swiggy options that fit your goals and budget.

---

## Why We Built This

College students order frequently from hostels and campuses, but face two everyday problems Swiggy's single-user flow doesn't solve:

- **Solo ordering costs more:** Students in the same hostel place separate orders and pay full delivery fees because there is no campus-level discovery, shared cart timer, or automatic bill split.
- **Blind food choices & budgets:** Between mess food, late-night snacks, and tight monthly allowances, it is hard to know what you've eaten, how much protein/calories remain, and which nearby Swiggy option fits both your diet and budget.

---

## What It Provides

### Campus Group Orders
- **Live campus radar & discovery** to spot active orders at your college.
- **Food & Instamart shared carts** (one restaurant or Instamart store per group order).
- **Server-authoritative timer lock** (`15 / 20 / 30 min`) so carts freeze cleanly at expiry.
- **Exact integer-paise bill splitting** (`subtotal + equal delivery fee share`, rounding remainder on the host).
- **Share confirmation & host checkout** via Swiggy MCP with delivery tracking.

### Nutri (AI Nutrition & Budget Coach)
- **Meal logging** from text descriptions or food photos (compressed client-side, parsed via NVIDIA NIM Vision with an editable preview before saving).
- **Targets & budget tracking** for daily calories, protein, carbs, fat, and daily/monthly spend.
- **Guarded AI chat** that routes each question accurately:
  - Direct **nutrition Q&A** (e.g., *"how much protein in one egg?"*) grounded in a sourced IFCT 2017 / USDA composition table.
  - Live **Swiggy Food**, **Instamart**, and **Dineout** recommendations ranked by diet, budget, and remaining protein/calories.
  - Hard guardrails blocking off-topic and medical-diagnosis requests before calling MCP.
- **Explicit-confirmation Add to cart** for Food & Instamart items (never places orders or collects payment automatically) plus **Add to diary**, data export, and full data deletion.

### Campus Pass (Demo Gate)
- Lightweight college-email sign-in (`.edu`, `.ac.in`) used to scope group orders by campus and keep Nutri data isolated per user.
- *Note:* Campus Pass is a prototype gate — it does not claim Swiggy Student Rewards verification, as the public Swiggy MCP surface does not expose student status.

---

## Architecture

One Next.js App Router app with isolated feature modules, server-side secret handling, and zero cross-feature imports:

```text
Browser (React + Tailwind)
  ├── /                Dashboard (Campus Pass + nearby restaurants + feature cards)
  ├── /group-orders    Feature 2 — Discovery, radar, shared cart, split, checkout
  └── /nutri           Feature 3 — Diary, photo/text meal parser, AI chat, budget
          │
          ├── Server Actions (Node runtime, secrets stay server-side)
          │     ├── shared/mcp/      ──► Swiggy MCP (Food, Instamart, Dineout, OAuth 2.1 PKCE)
          │     ├── shared/nim/      ──► NVIDIA NIM (text + vision, RPM queue & retry)
          │     └── shared/supabase/ ──► Supabase (service role for validated transitions)
          │
          └── Supabase JS (anon key + RLS + Realtime broadcast / polling fallback)
```

### Key Stack & Design Choices

| Layer | Technology | Role |
| --- | --- | --- |
| App & API | Next.js (App Router), React, TypeScript, Tailwind CSS | One deployable; server actions keep all tokens/keys off the client |
| Commerce | Swiggy MCP (`food`, `im`, `dineout`, `scenes`) | OAuth 2.1 PKCE, typed tool wrappers, 429 retry/backoff |
| AI | NVIDIA NIM (OpenAI-compatible) | Meal photo/text extraction, intent planning, nutrition Q&A (strict JSON + Zod validation) |
| Database | Supabase Postgres + Realtime | RLS-protected campus orders, meal logs, integer-paise money, UTC timestamps |
| Validation & Tests | Zod, Vitest, ESLint | Schema-validated LLM/MCP I/O and pure unit tests |

### Repository Layout

```text
app/                # App shell, catch-all feature mount, Swiggy OAuth callback, health endpoint
shared/             # Auth (Campus Pass), env config, feature registry, MCP, NIM, Supabase, UI primitives
features/
  ├── feature-2/    # Campus Group Orders (Food + Instamart)
  └── feature-3/    # Nutri (live-only meal coach & assistant)
supabase/
  └── migrations/   # Core schema + feature-2 + feature-3 additive migrations
tests/              # Shared unit tests
```

- **Folder isolation:** Feature code lives strictly in `features/<feature>/` and mounts via `shared/features/registry.ts`.
- **Money & time integrity:** All money is integer paise (`₹1 = 100 paise`); timers use authoritative Postgres timestamps (`closes_at`).
- **Rate-limit resilience:** Both Swiggy MCP and NVIDIA NIM clients handle `429`/timeouts with queued retries, backoff, and caching.

---

## Setup

### Prerequisites
- **Node.js 20+** and `npm`
- **Supabase** (local CLI stack or a hosted project)
- For live mode: **Swiggy MCP OAuth** credentials and an **NVIDIA NIM API key**

### 1. Install & configure environment

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local`:

```env
# App & Campus Pass
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_CAMPUS_EMAIL_DOMAINS=.edu,.ac.in
CAMPUS_PASS_COOKIE_SECRET=<random-secret>

# Supabase
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>

# Swiggy MCP ("mock" works offline for Group Orders; "live" required for Nutri)
SWIGGY_MCP_MODE=live
SWIGGY_TOKEN_ENCRYPTION_KEY=<random-secret>
SWIGGY_OAUTH_REDIRECT_URI=http://localhost:3000/api/auth/swiggy/callback

# NVIDIA NIM ("mock" works offline for Group Orders; "live" required for Nutri)
NVIDIA_NIM_MODE=live
NVIDIA_API_KEY=<your-nvidia-api-key>
```

> **Tip:** Never commit `.env.local`, and never prefix `NVIDIA_API_KEY` or tokens with `Bearer`.

### 2. Set up the database

```bash
npx supabase db reset
```

This applies all migrations (core schema, Group Orders cart/address migrations, and `20261218120000_feature-3_nutrimate.sql`) plus seed data.

### 3. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), sign in with a `.edu` or `.ac.in` email, and connect Swiggy to use live data.

**Docker alternative:**

```bash
docker compose up --build
```

---

## Verification Commands

```bash
npm run typecheck
npm run lint
npm test
npx vitest run --config features/feature-2/vitest.config.mts
npm run test:feature-3
npm run build
```

---

## Mode Notes

- **Group Orders** supports both `mock` mode (deterministic local fixtures, offline-safe) and `live` mode (real Swiggy MCP catalogs & carts).
- **Nutri** is **live-only** — it requires `SWIGGY_MCP_MODE=live`, `NVIDIA_NIM_MODE=live`, `NVIDIA_API_KEY`, and Supabase server credentials, and surfaces real errors instead of inventing fake recommendations.
- More feature-specific details live in [features/feature-2/README.md](features/feature-2/README.md) and [features/feature-3/README.md](features/feature-3/README.md).
