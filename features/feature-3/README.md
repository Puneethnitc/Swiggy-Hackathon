# Feature 3 — Swiggy Nutri

Personal food memory, estimated nutrition targets, paise budgets, and a guarded
two-stage food assistant backed by **live** Swiggy MCP and NVIDIA NIM data.
Feature code lives entirely in `features/feature-3/**`; the only shared edit is
the Feature 3 registry entry (`label: "Nutri"`, `path: "/nutri"`,
`status: "ready"`).

## Live-only contract

- There is **no** `mock.ts`, fixture catalog, fake recommendation fallback, or
  import of `shared/mcp/mock` / `shared/nim/mock`.
- `checkLiveRuntime()` shows a configuration error screen unless both
  `SWIGGY_MCP_MODE=live` and `NVIDIA_NIM_MODE=live` (plus the NIM key and
  Supabase server config) are present.
- Real OAuth, NIM, and MCP failures are shown to the user. If NIM is down,
  already-saved diary data stays readable and no fake parse or recommendation is
  invented.
- Swiggy errors (including 429/timeout after shared retry) produce an honest
  retry state. No live results means Nutri says so and suggests relaxing the
  query/budget.
- Add to cart for Food and Instamart recommendations is the only Swiggy mutation:
  it requires an explicit confirmation dialog, reads the current live cart, merges
  or refuses safely, and displays only the returned live cart response. No orders
  are placed, no tables booked, no payments collected, and no Swiggy order
  history is imported in this version.

## Environment

Copy `.env.example` to `.env.local` and set the live values:

```bash
SWIGGY_MCP_MODE=live
SWIGGY_TOKEN_ENCRYPTION_KEY=<strong random secret used by shared OAuth cookie>
SWIGGY_OAUTH_CLIENT_ID=<optional; shared connect route registers a DCR client if empty>

NVIDIA_NIM_MODE=live
NVIDIA_API_KEY=<server-only NVIDIA NIM API key>
# Optional model overrides:
# NVIDIA_NIM_TEXT_MODEL=...
# NVIDIA_NIM_VISION_MODEL=...

NEXT_PUBLIC_SUPABASE_URL=<local or hosted Supabase URL>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
SUPABASE_SERVICE_ROLE_KEY=<service role key (server-only)>
CAMPUS_PASS_COOKIE_SECRET=<existing shared Campus Pass secret>
```

Never commit keys or put `Bearer` in environment variables.

## Setup

1. Start local Supabase (if using the local stack) and apply migrations.
   The Feature 3 migration is additive:
   `supabase/migrations/20261218120000_feature-3_nutri.sql`.
   With a fresh local stack: `npx supabase db reset`. To apply only this
   migration to an already-running local database:
   `psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261218120000_feature-3_nutri.sql`.
2. Run the app: `npm run dev` and open `/nutri`.
3. Sign in with Campus Pass if prompted. The feature resolves the Campus Pass
   email to a local Supabase profile using a feature-local resolver (same
   pattern as Feature 2, no cross-feature imports).
4. Create your Nutri profile and press **Save profile & targets**.
5. Press **Connect Swiggy** and complete the shared OAuth flow.

### OAuth route note

Nutri reuses the shared `/api/auth/swiggy/connect` and
`/api/auth/swiggy/callback` routes. The shared callback currently redirects to
`/group-orders/new?swiggy=connected` and does not support `returnTo`. This is
allowed by the contract (`returnTo` optional), so Nutri relies on the shared
HTTP-only `swiggy_tokens` cookie (path `/`) and asks you to open Nutri again
from the app navigation after connecting. Expired tokens are refreshed by the
shared resolver; revoked/unrefreshable tokens show **Reconnect Swiggy**.

## Demo / live verification path

With live environment values and a real Swiggy authorization:

1. Create a profile (diet, goals, budgets, consents) and confirm estimated
   targets appear.
2. Connect Swiggy OAuth.
3. Log a hostel lunch using text or a photo. Review the editable preview (fix
   any low-confidence items), then press **Save meal**.
4. Ask **What should I eat for dinner?** — verify up to 3 primary live Food
   recommendations with provenance, fetched time, item price vs final payable
   note, nutrition estimate source, and allergen warning.
5. Ask **Find healthy snacks under ₹150** — verify live Instamart products with
   in-stock variants only and variant prices.
6. Ask **Suggest a place to eat out** — verify live Dineout restaurants show only
   returned fields and clearly state that menus/prices/nutrition/booking are
   unavailable.
7. Ask an off-topic question (e.g. “write code for me”) — verify a food-only
   refusal with no NIM/Swiggy tool calls.
8. Optionally use **Add to diary** on a Food recommendation, confirm the
   dialog, and verify the estimated item appears in Today.
9. Use **Add to cart** on a Food or Instamart recommendation, confirm the dialog,
   and verify the card shows the returned live cart quantity and totals. A live
   Food cart from another restaurant should be refused rather than replaced.
10. Check Today, History (weekly summary/export/delete), Profile (**Delete my
    Nutri data**), and in-app reminders (opt-in, quiet hours, daily cap,
    dedupe).

### What cannot be verified without credentials

With mock modes or empty `NVIDIA_API_KEY` / Swiggy tokens, live NIM parsing,
live OAuth connect/refresh, and live Food/Instamart/Dineout calls cannot be
exercised. The implementation deliberately reports a configuration error or
connect/reconnect state in that situation rather than substituting mock data.

## Tests and checks

```bash
npm run typecheck
npx eslint features/feature-3 shared/features/registry.ts tests/registry.test.ts --max-warnings=0
npm test
npm run test:feature-3
npm run build
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
  -v ON_ERROR_STOP=1 -f features/feature-3/tests/rls-write-verification.sql
```

The RLS script creates two local demo identities inside a transaction and proves
a second `authenticated` user cannot SELECT, INSERT, UPDATE, or DELETE another
user's `feature3_*` rows; it rolls everything back and does not use service-role
results as proof.

Feature tests cover deterministic target calculation, nutrition/composition
arithmetic, paise budget arithmetic, deterministic ranking, effective-diet
filtering, live cart merge/refusal safety, food-only guardrails, proactive rule
deduplication/opt-in/quiet-hours/cap, profile validation consent rules, and the
live-only runtime guard. Mobile layout is checked at 390px width via headless
Chromium (`document.documentElement.scrollWidth <= 390` and screenshot review).

## Local decisions

| Topic | Decision |
| --- | --- |
| Shared types | `shared/supabase/types.ts` is frozen and lacks `feature3_*` tables, so Feature 3 uses a feature-local untyped client adapter in `server/db.ts`, always scoped to the resolved actor profile id. All tables still enforce `auth.uid() = user_id` RLS. |
| Session / writes | All personal reads and writes run in server actions scoped to the Campus Pass actor using the service-role Supabase client (server-only). No shared file was changed to add a request-scoped Supabase client. |
| Migration | One additive migration creates 8 `feature3_*` tables with `auth.uid()` RLS policies, integer paise budgets/spend, UTC timestamps, and dedupe uniqueness constraints. |
| Food composition | `data/food-composition.ts` is a small sourced reference table (IFCT 2017 / USDA approximations). It is used only for clearly labeled estimates; live restaurant/menu/product/price/stock fields are never invented. |
| Price display | Food cards show item price, Instamart cards show in-stock variant price, and Dineout omits price. All cards state that delivery/taxes/handling/offers are not included unless a live cart returns them. None of these are presented as final payable amount. |
| Nutrition estimates | Dish/product nutrition uses a composition reference when a name matches; otherwise the estimate is marked unavailable (or `ai_estimate` when from NIM extraction). Dineout never fabricates menu or nutrition data. |
| Assistant orchestration | Deterministic off-topic/medical guardrails run before NIM. NIM only outputs a strict Zod-validated `AssistantPlan`. Swiggy wrappers are called only for recommendation intents with allowed services and a connected token. Off-topic/order/import plans never call MCP. |
| Ranking and diet | Deterministic scoring in `lib/rank.ts`: budget fit, protein gap, calorie fit, rating, ETA, diet filter, repeat-meal penalty, tie-breakers by name/id. Up to 3 primary cards per requested service when enough live options exist. The saved profile diet is a hard constraint; a request can only make it more restrictive (`non_vegetarian` → `eggetarian` → `vegetarian` → `vegan`). Food `vegFilter` and the Instamart name filter use the effective diet. Live Food data cannot reliably distinguish egg dishes from meat for eggetarians, and vegan/Instamart diet compatibility is not fully verified by live fields, so obvious non-compatible names are excluded conservatively and notices state the limitation. Allergen safety is never guaranteed. |
| Photo uploads | Photos are compressed in the browser to fit the server-action body limit (root Next config is frozen). Photos are sent to NIM for analysis and are not stored as files; only a SHA-256 fingerprint is saved when the user opts in. Low-confidence previews require explicit review confirmation before saving. |
| Notifications | Pure rule engine in `lib/proactive.ts`; server persistence filters by opt-in, IST quiet hours (including overnight wrap), daily cap, and `unique (user_id, dedupe_key)`. In-app only; no push/email. Rules are evaluated when state loads (Today/profile/meal changes) and after assistant turns. Proactive **live-offer notifications are not enabled in this version**: `server/notifications.ts` does not supply a fresh live offer, and `freshLiveOffer` in `lib/proactive.ts` is future work only. |
| Add recommended meal | Food cards with a nutrition estimate offer **Add to diary** after an explicit confirmation dialog. The server action reads the stored live recommendation row (not client-supplied nutrition) and saves a single item; logged spend uses item price only. |
| Add to cart | Live Food/Instamart cards with cart identifiers from the stored recommendation offer **Add to cart** after an explicit confirmation dialog. The server action validates the actor and recommendation row, reads the current live cart, merges the item (Food refuses a cart from another restaurant instead of replacing it), and shows only the live cart response quantity and totals. No order or payment is placed. The confirmation copy explains it changes the real Swiggy cart. |
| Delete / export data | Profile has **Delete my Nutri data** with confirmation, deleting only this feature's user-scoped rows. History exports a JSON diary download. |
| Features out of scope | No order placement, table booking, payment collection, or order-history import (add-to-cart only); no direct browser calls to Swiggy MCP or NIM; no Feature 1/2 imports; no new dependencies. |
| Root registry test | `tests/registry.test.ts` now expects `/nutri`, `status: "ready"`, and label `Nutri`. It keeps the stub render assertions for Features 1 and 2, while Feature 3 is checked as a loadable client entry whose state loads after mount rather than as immediate SSR content. |
| Error handling | Intentional `Feature3Error` messages are shown to the user. Unknown server errors are logged server-side with token/secret redaction and return a generic user-facing message; raw Supabase/internal errors are not sent to the browser. |
