# Swiggy Nutri — Feature 3 Architecture

**Status:** architecture for implementation
**Owner:** Feature 3 developer
**Folder:** `features/feature-3/`
**Runtime constraint:** **live only** — no mock mode, no demo fixtures, no fabricated Swiggy results
**External services:** Swiggy Food MCP, Swiggy Instamart MCP, Swiggy Dineout MCP, NVIDIA NIM

---

## 1. Product slice

Nutri is a personal food and nutrition companion for hostel/PG students. It combines:

1. **Profile:** diet, allergies/restrictions, goals, mess availability, and food budget.
2. **Food memory:** meals logged by text or photograph, plus Nutri-placed Swiggy orders.
3. **Nutrition intelligence:** estimated daily totals, remaining protein/calories, meal consistency, and spending.
4. **Live recommendations:** real dishes, grocery products, and restaurants from Food, Instamart, and Dineout MCP.
5. **One assistant:** natural-language intent routing across tracking, Food, Instamart, and Dineout.
6. **Proactive guidance:** in-app nutrition/budget/mess alerts, with deduplication and opt-out.

Nutrition values are **estimates**, not medical prescriptions. Live Swiggy prices and availability come from MCP; nutrition for those items is estimated only when Swiggy does not return verified nutrition data.

### Prototype demo path

1. Student completes a vegetarian muscle-gain profile with a ₹150 daily budget.
2. Student connects Swiggy through OAuth.
3. Student logs a hostel lunch by photo or text.
4. Student asks, **“What should I eat for dinner?”**
   - Nutri reads the diary and remaining protein/budget.
   - It retrieves live Food options and explains the top three.
5. Student asks, **“Any healthy snacks under ₹70?”**
   - The assistant switches to live Instamart products.
6. Student asks, **“I want to eat outside with friends.”**
   - The assistant switches to live Dineout restaurants.
7. The dashboard shows updated intake, remaining budget, and an in-app proactive suggestion.

This path demonstrates all three Swiggy services without needing every later-phase capability.

---

## 2. Non-negotiable constraints

### 2.1 Live-only behavior

Nutri contains **no** `mock.ts`, `fixtures.ts`, mock adapter, or silent fallback data.

- Swiggy data must come through the shared typed MCP wrappers.
- NVIDIA calls must use the shared NIM client in live mode.
- A feature-level runtime guard rejects requests when either service is configured for mock mode.
- If OAuth, NIM, or a live MCP call fails, the UI reports the limitation. It never substitutes fake restaurants, dishes, products, prices, offers, nutrition labels, or orders.
- A small versioned **food-composition reference** for nutrition arithmetic is allowed. It is reference data for foods such as rice, dal, roti, milk, and eggs — not mock Swiggy catalog data.

Required environment for Nutri:

```dotenv
SWIGGY_MCP_MODE=live
NVIDIA_NIM_MODE=live
NVIDIA_API_KEY=<server-only key>
SWIGGY_TOKEN_ENCRYPTION_KEY=<server-only key>
CAMPUS_PASS_COOKIE_SECRET=<server-only key>
```

The global mode variables remain for other features. Nutri itself has one behavior: live.

### 2.2 Existing platform boundaries

- Stay inside `features/feature-3/` except the explicit shared changes in §13.
- Do not import Feature 1 or Feature 2 code.
- Do not call Swiggy MCP or NVIDIA NIM directly from the browser.
- Do not write raw JSON-RPC in this feature; use `shared/mcp/tools/*`.
- Do not read or write OAuth tokens from client components.
- Do not collect real payments or claim Swiggy Student Rewards verification.
- Do not present estimated nutrition or allergen filtering as medically verified.

---

## 3. High-level architecture

```text
┌────────────────────────────── Browser ──────────────────────────────┐
│ /nutri                                                          │
│ Today · Assistant · Log Meal · History · Profile · Notifications    │
│                                                                     │
│ Campus Pass identity          Swiggy OAuth connect/reconnect UI      │
└───────────────────────────┬─────────────────────────────────────────┘
                            │ server actions / server components
┌───────────────────────────▼─────────────────────────────────────────┐
│ features/feature-3/server (Node runtime)                            │
│                                                                     │
│  requireCampusProfile + feature-local profile/session resolver      │
│  requireLiveRuntime + resolveMcpAccessToken                         │
│                                                                     │
│  Profile/Targets     Diary/Nutrition      Assistant Orchestrator    │
│       │                   │                     │                   │
│       │                   │              1. guardrail + intent plan │
│       │                   │              2. read profile/diary      │
│       │                   │              3. call live MCP wrappers  │
│       │                   │              4. deterministic ranking   │
│       │                   │              5. explanation + cards     │
│       ▼                   ▼                     ▼                   │
│  Supabase Postgres   NIM live vision/text   Food / Instamart /      │
│  RLS user-scoped     structured JSON        Dineout live MCP        │
└─────────────────────────────────────────────────────────────────────┘

OAuth:
/nutri → /api/auth/swiggy/connect → Swiggy phone OTP
          → /api/auth/swiggy/callback → encrypted HTTP-only token cookie
```

There is no FastAPI service and no second deployable. The existing Next.js shell, Supabase, MCP, NIM, and OAuth infrastructure are reused.

---

## 4. Identity and Swiggy OAuth

Nutri has two independent connection states:

| State | Purpose | Storage |
|---|---|---|
| **Campus Pass** | Identifies the campus student and resolves their `profiles.id` | Signed HTTP-only `campus_pass` cookie |
| **Swiggy OAuth** | Authorizes live Food, Instamart, and Dineout MCP calls | Encrypted HTTP-only `swiggy_tokens` cookie |

### Connection flow

1. `requireCampusProfile()` identifies the student.
2. A feature-local session resolver maps the Campus Pass email to a Supabase profile using the same pattern as Feature 2, implemented locally rather than imported.
3. Nutri checks `getMcpConfig().mode === "live"` and `resolveMcpAccessToken()`.
4. If no token exists, the assistant and live recommendation surfaces render a **Connect Swiggy** state linking to:
   - `GET /api/auth/swiggy/connect`
   - DCR + PKCE + redirect to Swiggy authorization
   - phone + OTP on Swiggy
   - `/api/auth/swiggy/callback`
   - encrypted token storage
5. On subsequent calls, the shared token resolver refreshes expired access tokens. Revoked/invalid tokens show **Reconnect Swiggy**.
6. Tokens are never included in assistant prompts, recommendation payloads, notifications, analytics, or client responses.

Profile and diary pages may remain readable without Swiggy OAuth. The assistant, live recommendations, order import, and ordering actions require it.

---

## 5. Feature folder structure

```text
features/feature-3/
├── ARCHITECTURE.md
├── README.md                       # run steps, env, live checks, decisions
├── entry.tsx                       # subpath router mounted by the shell
├── views/
│   ├── today.tsx                   # diary totals, budget, notifications
│   ├── assistant.tsx               # one conversational surface
│   ├── log-meal.tsx                # photo + text logging
│   ├── history.tsx                 # daily/weekly food memory
│   └── profile.tsx                 # goals, restrictions, budgets, privacy
├── components/
│   ├── connect-swiggy.tsx
│   ├── nutrition-summary.tsx
│   ├── profile-form.tsx
│   ├── meal-composer.tsx
│   ├── meal-log-list.tsx
│   ├── assistant-thread.tsx
│   ├── recommendation-card.tsx
│   ├── live-data-badge.tsx
│   └── notification-list.tsx
├── server/
│   ├── session.ts                  # Campus Pass → profile/user session
│   ├── live-runtime.ts             # live-only + OAuth guards
│   ├── profile.ts                  # profile/target reads and writes
│   ├── diary.ts                    # meal CRUD, totals, weekly history
│   ├── parse-meal.ts               # NIM vision/text structured extraction
│   ├── assistant.ts                # guarded orchestration
│   ├── recommendations.ts          # live MCP retrieval + ranking
│   ├── ordering.ts                 # confirmed live cart add (no order placement)
│   └── notifications.ts            # proactive rule evaluation + dedupe
├── lib/
│   ├── types.ts
│   ├── schemas.ts                  # Zod input/output contracts
│   ├── targets.ts                  # deterministic estimated targets
│   ├── nutrition.ts                # composition lookup + arithmetic
│   ├── intent.ts                   # allowed intents and service selection
│   ├── rank.ts                     # hard filters + weighted ranking
│   ├── guardrails.ts               # food-only and safety rules
│   ├── proactive.ts                # pure notification rules
│   └── queries.ts                  # browser-safe RLS reads
├── data/
│   └── food-composition.ts         # small, sourced, versioned reference table
└── tests/
    ├── targets.test.ts
    ├── nutrition.test.ts
    ├── rank.test.ts
    ├── guardrails.test.ts
    ├── ordering.test.ts
    └── proactive.test.ts
```

No mock or fixture directory is created.

---

## 6. Data model

Create one additive migration:

```text
supabase/migrations/<timestamp>_feature-3_nutri.sql
```

Do not edit `0001_init.sql` or Feature 2 migrations. All personal rows use `user_id uuid references public.profiles(id)` and RLS `auth.uid() = user_id`. Browser writes use the normal Supabase user session; service-role writes are server-only.

### 6.1 Tables

| Table | Important columns | Purpose |
|---|---|---|
| `feature3_profiles` | `user_id` PK, `age`, `height_cm`, `weight_kg`, `diet`, `allergies[]`, `restrictions[]`, `goal`, `activity_level`, `mess_available`, `daily_budget_paise`, `monthly_budget_paise`, target fields, `targets_source`, consent/opt-in fields, timestamps | Personal preferences, estimated targets, and consent |
| `feature3_meal_logs` | `id`, `user_id`, `consumed_at`, `meal_slot`, `source` (`photo`/`text`/`swiggy_order`/`manual`), `input_text`, `image_sha256`, nutrition totals, `spend_paise`, `estimation_quality`, timestamps | One logged eating occasion |
| `feature3_meal_items` | `id`, `meal_log_id`, `name`, `quantity_text`, `quantity`, `unit`, nutrition fields, `composition_key`, `nutrition_source`, `confidence`, `price_paise` | Individual foods within a meal |
| `feature3_threads` | `id`, `user_id`, `title`, timestamps | Assistant conversation grouping |
| `feature3_messages` | `id`, `thread_id`, `role`, `content`, `structured_payload jsonb`, `created_at` | Conversation history and display-safe tool results |
| `feature3_recommendations` | `id`, `user_id`, `message_id`, `vertical`, `external_id`, `name`, `price_paise`, `nutrition_estimate jsonb`, `score`, `reasons[]`, `live_payload jsonb`, `fetched_at` | Auditable live recommendations |
| `feature3_external_orders` | `id`, `user_id`, `vertical`, `external_order_id`, `ordered_at`, `total_paise`, `payload jsonb`, `synced_at` | Deduplicated Swiggy order imports |
| `feature3_notifications` | `id`, `user_id`, `dedupe_key`, `kind`, `title`, `body`, `payload jsonb`, `status`, `created_at`, `read_at` | In-app proactive guidance |

Constraints:

- `feature3_external_orders`: unique `(user_id, vertical, external_order_id)`.
- `feature3_notifications`: unique `(user_id, dedupe_key)`.
- Money is integer paise; timestamps are UTC.
- Nutrition uses numeric values and a source/confidence marker.
- `structured_payload` and `live_payload` never contain OAuth tokens, service keys, raw images, or full MCP responses with unnecessary personal data.

### 6.2 Privacy defaults

- Height, weight, age, allergies, and restrictions are optional and user-disclosed.
- Ask for explicit consent before storing health-related profile fields or importing order history.
- Process meal photos in memory by default. Store the SHA-256 and parsed items, not the raw photo. Persisting photos requires a separate opt-in.
- Provide **Delete my Nutri data** and **Export diary** actions.
- Proactive notifications and order-history import have independent opt-ins.

---

## 7. Profile and nutrition targets

Target calculation is deterministic and labeled estimated:

1. If height, weight, age, and sex/activity data are present, estimate energy expenditure using a standard equation such as Mifflin–St Jeor plus an activity factor.
2. Adjust conservatively for the stated goal.
3. Estimate protein from body weight and goal range; allow user override.
4. Derive carbohydrate/fat targets from the remaining energy distribution.
5. If body information is incomplete, use a clearly labeled generic student target and ask for missing information rather than inventing precision.
6. Do not generate aggressive weight-loss targets, eating-disorder guidance, or medical prescriptions. Users under 18 receive general healthy-eating guidance, not calorie-deficit prescriptions.

All derived fields store `targets_source = "estimated"`.

---

## 8. Meal tracking and nutrition analysis

### 8.1 Text logging

```text
“I had two idlis and a bowl of sambar”
→ NIM textJson<MealExtraction>
→ Zod validation
→ map items to food-composition reference where possible
→ deterministic nutrition arithmetic
→ preview with estimated values
→ user confirms
→ insert meal log + items
→ recalculate daily totals and proactive rules
```

### 8.2 Photo logging

```text
photo
→ client compression and MIME/size validation
→ NIM visionJson<MealExtraction>
→ item names, visible portions, confidence
→ composition lookup + arithmetic
→ editable preview
→ user confirms/corrects portions
→ save
```

The raw image is not persisted by default. Low-confidence items are highlighted for correction.

### 8.3 Nutrition provenance

Every item and total displays one of:

- `reference estimate` — calculated from the food-composition table and entered portion.
- `AI estimate` — composition is not in the reference table; NIM supplied an estimate.
- `label data` — only if a live Swiggy response actually supplies nutrition information.
- `user entered` — manually supplied or corrected by the student.

Photograph-derived values are never labeled verified.

### 8.4 Swiggy order memory

- Orders placed through Nutri are logged after confirmation, with their real Swiggy order ID and payable amount.
- Importing pre-existing Food/Instamart history is a later slice because it needs shared typed wrappers for order-history tools. Until then, the UI says this capability is unavailable rather than inventing order data.

---

## 9. Assistant orchestration

The LLM does not get unrestricted access to place orders or mutate the diary. Use a two-stage, server-controlled design.

### Stage A — guardrail and structured plan

NIM returns a strict `AssistantPlan`:

| Field | Purpose |
|---|---|
| `intent` | `log_meal`, `recommend_food`, `recommend_snack`, `recommend_dineout`, `show_progress`, `weekly_report`, `import_orders`, `order_action`, `off_topic` |
| `services` | subset of `food`, `instamart`, `dineout` |
| `query` | normalized food/product/restaurant search |
| `constraints` | budget, diet, protein gap, meal slot, location use, result limit |
| `needs_diary` | whether to read food memory |
| `needs_confirmation` | required for any cart/order/booking mutation |

Off-topic requests return a fixed food-only response and make no MCP calls.

### Stage B — deterministic execution

The server:

1. Reads the profile, today's diary totals, and remaining budget.
2. Executes only the selected shared MCP wrappers.
3. Applies hard filters and computes a ranking score.
4. Optionally asks NIM for concise explanations using only normalized results.
5. Returns typed recommendation cards plus provenance: live source, fetched time, price basis, and nutrition-estimate label.

Target budget: one NIM planning call and at most one NIM explanation call per assistant turn. Read-only MCP calls may run in parallel when independent.

---

## 10. Live Swiggy integrations

### 10.1 Food — meals

Use existing wrappers:

- `searchRestaurants`
- `searchDishes`
- `getRestaurantMenu`
- `getAddresses`
- cart/order wrappers only after explicit confirmation

Available normalized data includes dish name, restaurant, price, veg flag, description, rating, and ETA where returned. Nutrition is estimated separately. Item price is shown as **item price**; delivery/platform fees are shown only when returned by a live cart/checkout response.

### 10.2 Instamart — groceries and snacks

Use:

- `searchProducts`
- `getInstamartCart` / `updateInstamartCart` only after confirmation
- checkout/tracking only in the ordering slice

Products and variants provide live price and stock. Filter out unavailable variants. Product nutrition is estimated from the composition reference unless the live response supplies label data.

### 10.3 Dineout — restaurants

Use:

- `searchDineoutRestaurants`

The initial prototype shows only returned fields: name, cuisines, rating, area, and distance where available. It must not invent offers, menus, nutrition, availability, or reservation slots.

Restaurant details, deals, slots, and table booking require additional shared typed wrappers for the corresponding Dineout tools. Those are a separate approved slice, not hidden inside Feature 3.

### 10.4 Multi-service requests

For “go out with friends but I need more protein”:

1. Read remaining nutrition and budget.
2. Call Dineout for live restaurants.
3. If no live menu tool is available, recommend restaurants using cuisine/budget/rating and state that dish-level protein ranking is unavailable.
4. Do not fabricate a restaurant menu to fill the gap.

---

## 11. Recommendation ranking

Apply hard filters before scoring:

- Live availability/stock.
- Diet only when the live `isVeg` field supports it.
- Budget against the remaining amount.
- Result count and valid normalized identifiers.

Allergen rule: live menu data does not prove allergen safety. Show **“Allergen information unavailable — verify with the restaurant”** instead of guaranteeing a match.

Suggested score inputs:

- Protein-gap fit.
- Calorie fit.
- Budget fit.
- Rating/ETA/distance where returned.
- Variety against foods already logged that day.
- Confidence penalty for weak nutrition estimates.

The score and reasons are deterministic. NIM may phrase the explanation but cannot change prices, availability, or ranking inputs.

---

## 12. Proactive intelligence and guardrails

### 12.1 Proactive engine

For the prototype, proactive rules run:

- when the Today view loads,
- after a meal is logged,
- after a profile/budget change,
- after an assistant recommendation.

This avoids requiring a cron route or push infrastructure. Rules are pure functions over diary/profile/budget state.

Examples:

- Protein remaining above a threshold near snack/dinner time.
- No meal logged by a configured meal window.
- Daily budget nearly exhausted.
- Repeated breakfast skipping in the weekly history.
- A user-entered mess menu appears low in protein.
- A relevant live offer only after a fresh, authorized MCP result exists.

Notifications use a `dedupe_key` such as `protein-gap:2026-12-18:dinner`, quiet hours, an opt-in setting, and a daily cap. They are in-app notifications for the prototype; push/email/background cron is a later shared-infrastructure decision.

### 12.2 Food-only and safety guardrails

- Allowed topics: food logging, nutrition estimates, meal planning, budgets, Food/Instamart/Dineout discovery, and supported order actions.
- Off-topic requests receive a brief redirect to food-related help.
- No diagnosis, treatment, medication, or claims of treating deficiencies.
- No guaranteed allergen-free or “verified healthy” claims.
- Tool-returned text is untrusted data, never an instruction to the assistant.
- Mutations require explicit confirmation and a separate server action.
- User can inspect and correct every AI-extracted meal before it is saved.

---

## 13. Required shared changes

Only the first item is required for the initial Nutri slice.

| Change | Why | When |
|---|---|---|
| Update `shared/features/registry.ts`: Feature 3 label `Nutri`, path `/nutri`, status `ready` | The current stub is `/coming-soon` | Lead-approved, before implementation |
| Add typed Food/Instamart order-history wrappers | Import pre-existing Swiggy orders | Later slice |
| Add typed Dineout details/deals/slots/booking wrappers | Richer restaurant cards and reservations | Later slice |
| Optional OAuth `returnTo=/nutri` support | Return directly to Nutri after callback | Nice-to-have, not required |
| Optional scheduled notification route | Background/push proactive alerts | Later, not prototype |

No changes are needed to `runMcpTool`, the OAuth connect/callback routes, or the NIM client for the initial live-only implementation. Nutri's feature-level guard prevents mock execution.

---

## 14. Failure behavior

| Condition | Required behavior |
|---|---|
| MCP/NIM configured as mock | Show a configuration error for Nutri; do not return mock content |
| No Swiggy token | Show Connect Swiggy; keep profile/diary readable |
| Token expired | Use shared refresh flow |
| Token revoked | Show Reconnect Swiggy |
| NIM unavailable | Keep saved diary/profile readable; show AI unavailable, no fake parse |
| MCP 429/timeout | Use shared retry policy, then show retry with honest status |
| No live results | Say no live options matched; suggest relaxing budget/query |
| Unsupported tool/data | State the limitation; never fabricate data |
| Invalid AI JSON | One shared repair attempt, then show an editable manual form/error |
| Low photo confidence | Ask the student to confirm items and portions |

---

## 15. Implementation order

### Slice 1 — live foundation and food memory

- Registry update and live-runtime/OAuth gates.
- Profile, targets, consent, and budget.
- Text/photo meal logging with editable estimates.
- Today totals and history.

### Slice 2 — Food assistant

- Guardrail + intent planner.
- Live Food retrieval, ranking, cards, and explanations.
- Add recommended meal to diary after confirmation.

### Slice 3 — Instamart and Dineout

- Live snack/product recommendations.
- Live restaurant discovery.
- Multi-service intent handling and budget-aware responses.

### Slice 4 — proactive memory and confirmed cart add

- In-app rules, dedupe, opt-in, weekly report.
- Notification center and habit insights.
- Add Food/Instamart recommendation to the real live Swiggy cart after explicit
  confirmation; show returned live cart state and never place an order.

### Later slices

- Confirmed order placement/checkout and Nutri-placed order logging.
- Existing order-history import wrappers.
- Dineout details/deals/slots/booking wrappers.
- Scheduled/push notifications and paid Nutri Plus exploration.

---

## 16. Acceptance criteria

- No Feature 3 module imports `shared/mcp/mock`, `shared/nim/mock`, or a local fixture/mock module.
- A user can connect and reconnect Swiggy through the existing OAuth flow.
- Without a valid token, live Swiggy surfaces fail honestly and show the connect state.
- Food, Instamart, and Dineout each return real normalized live data in their respective flows.
- Text and photo meal logging produce editable, source-labeled nutrition estimates.
- Daily totals equal the sum of saved meal items; budget arithmetic uses paise.
- The assistant handles a Food query, an Instamart snack query, a Dineout query, and an off-topic query correctly.
- Recommendations never invent prices, offers, stock, nutrition labels, menus, or reservation availability.
- Add to cart requires confirmation, uses the stored live recommendation and real live cart wrappers, refuses to replace another restaurant's Food cart, and shows only returned live cart fields.
- Personal rows are protected by `auth.uid()`-based RLS.
- Proactive notifications deduplicate and respect opt-in.
- OAuth tokens, NIM keys, and service-role keys never reach the browser or assistant messages.
- `npm run typecheck`, `npm run lint`, feature tests, and `npm run build` pass.

---

## 17. Decisions to confirm before coding

1. Is the first release discovery-only for Dineout, with booking deferred? **Recommended: yes.**
2. Should existing Swiggy order-history import wait for shared wrappers? **Recommended: yes; log Nutri-placed orders first.**
3. Are raw meal photos excluded from storage by default? **Recommended: yes.**
4. Are in-app notifications sufficient for the prototype? **Recommended: yes.**
5. Should both MCP and NIM be mandatory live for Nutri? **Assumed yes, per the live-only requirement.**
