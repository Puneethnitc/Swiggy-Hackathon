# MessPass (`features/feature-1`)

Menu photo → strict `MessMenu` → scored meal windows → exactly three Escape Deals
→ the frozen `/group-orders/new` handoff. All implementation code is local to this
folder; shared MCP, NIM, auth, money, and UI contracts are unchanged.

## Run the demo

From the repository root:

```bash
npm ci
npm run dev
```

Open `http://localhost:3000/messpass`. The defaults are
`NVIDIA_NIM_MODE=mock` and `SWIGGY_MCP_MODE=mock`; no NVIDIA key, Swiggy token,
Supabase session, or database setup is needed.

1. Choose **Use camera** on a phone or **Choose photo** on any device.
2. Wait for the compressed preview, then select **Find today's escape**.
3. Expect a visible **Demo menu** badge, **Demo deal** labels, a mess verdict,
   and exactly three cards at or below the configured price/ETA limits.
4. Select **Order with friends** to hand the restaurant, dish, and integer-paise
   price to `/group-orders/new`.
5. Select **History**, or scan the same image again, to reuse the saved result
   without another NIM call. **Retake** clears the current preview, not history.

Live mode is an env switch only: set `NVIDIA_NIM_MODE=live` with
`NVIDIA_API_KEY`, and `SWIGGY_MCP_MODE=live` with the shared Swiggy OAuth setup.
The feature never calls either provider directly.

## Fixtures and honest fallback states

- **Shared mock NIM** returns the deterministic lunch/dinner menu in
  `shared/nim/mock.ts`; when `NVIDIA_NIM_MODE=mock`, `lib/fixtures.ts`
  deterministically selects among distinct demo menus by `imageHash` (while
  preserving the shared default for repeated hashes) and labels every mock scan
  **Demo menu** without claiming image recognition.
- **Shared mock Food** is read through `searchRestaurants`, `getRestaurantMenu`,
  and `searchDishes` in `shared/mcp/tools/food.ts`, driven by queries derived from
  the meal's food items. Mock dishes are labeled **Demo deal**.
- **`lib/fixtures.ts` → `DEMO_MENU`** is the curated fallback for NIM auth,
  rate-limit, timeout, network, or invalid-JSON failures. A warning explains the
  failure and offers a forced retry.
- **`lib/fixtures.ts` → `DEMO_DISHES`** completes a board in mock/fallback mode
  when fewer than three dishes pass the caps. In `SWIGGY_MCP_MODE=live`, fixture
  deals are never added; if fewer than three verified live dishes qualify under
  ₹120 and 20 min, MessPass displays only the qualifying live deals with an
  explanatory warning.
- No real orders, payments, addresses, student records, or secrets are used.
  Only `visionJson` and Food discovery/menu wrappers (`searchRestaurants`,
  `getRestaurantMenu`, `searchDishes`, `getAddresses`) cross the shared
  integration boundary; cart/order wrappers are never called.

## Tests and verification

```bash
npm run typecheck
npm run lint
npm test
npx vitest run --root features/feature-1 --config ../../vitest.config.mts --no-cache --no-fsModuleCache
npm run build
npm run smoke
npm run secrets:check
```

The root Vitest include pattern is frozen at `tests/**/*.test.ts`, so `npm test`
runs the shared suite while the separate `--root features/feature-1` command runs
this feature's tests without changing root config.

Latest local results (2026-12-14):

| Check | Actual result |
| --- | --- |
| TypeScript | pass |
| ESLint | pass |
| Shared tests | 10 files, 36 tests pass |
| Feature tests | 5 files, 15 tests pass |
| Production build | pass |
| HTTP smoke | all 6 route/API checks pass |
| Client secret scan | 16 bundles, 0 findings |
| 390px Chrome PNG-menu run | pass; 123ms scan-to-results, 3 deals, 390px document width, valid handoffs, cached re-scan |

The browser run used a production build with both integrations in mock mode and
a temporary 900×650 PNG menu. The screenshot was visually inspected; temporary
browser scripts and screenshots are not committed. The 123ms measurement is this
local mock run, not a promise for every device or live provider.

Live NIM and Swiggy rehearsal remains **blocked on the credentials documented in
`docs/phase-1-shell.md`**. Live wrappers are wired, but no live success is claimed.

## Local architecture decisions

| Date | Decision | Why | Contract impact |
| --- | --- | --- | --- |
| 2026-12-14 | Keep the last five full results in `localStorage`; store no image bytes or photos. | `menu_scans` RLS expects Supabase `auth.uid()`, while Campus Pass is a signed demo cookie. Mapping it to seeded users or using the service role would add auth/RLS complexity for a local demo. | None; no migration |
| 2026-12-14 | Cache by the compressed image's SHA-256 in both device history and a bounded server read-through cache. | Device reuse survives reloads/server restarts; the server cache dedupes uncached clients and concurrent requests. Cached scans return before NIM. Forced retry bypasses both layers. | None |
| 2026-12-14 | Namespace the server cache by a SHA-256 of the Campus Pass profile email, or `guest`. | Uses the frozen Campus Pass profile without persisting or returning its PII. Device history contains menu/deal results only and is not account-synced. | None |
| 2026-12-14 | Resize to 1600px and target a 640KiB JPEG, stricter than the requested 1.5MB ceiling. | Base64 plus the Server Action envelope stays below Next.js's unchanged default 1MB action body limit. | None |
| 2026-12-14 | Use shared `visionJson` and deterministic local why-now copy. | The helper provides one vision call and at most one JSON-repair text call; explanations require no extra NIM call. | None |
| 2026-12-14 | Rank eligible dishes with price 35%, rating 30%, ETA 20%, and mess-score urgency 15%; always fill to three with labeled fixtures if needed. | Readable, deterministic, unit-testable ranking with hard price/ETA filters and integer paise. | None |
| 2026-12-14 | Treat biryani/thali/combo/bowl items as complete meals in the variety heuristic. | Prevents chicken biryani from being penalized as a single non-staple dish; soya + cabbage still scores low as required. | None |
| 2026-12-15 | Derive Food search queries from the worst meal's items, call `getRestaurantMenu` + `searchDishes` with `Restaurant` ETA carry-forward, and compare dishes against mess items. | Ensures recommendations and `whyNow` copy reflect the uploaded menu instead of static `"Lunch budget meals"`. | None |
| 2026-12-15 | Deterministically map `imageHash` across curated `DEMO_MENUS` in mock NIM mode, and stop padding with `DEMO_DISHES` in live MCP mode when `< 3` deals qualify. | Distinct uploaded photos produce distinct demo menus/deals offline while keeping live mode strictly honest. | None |

## Source map

- `server/analyze-menu.ts` — input/image-hash validation, Campus Pass cache scope,
  shared NIM/Food adapters, normalized action errors.
- `lib/analysis.ts` — parse/score/search/rank workflow, warnings, cache reads.
- `lib/mess-score.ts`, `lib/deals.ts` — pure heuristics.
- `lib/image.ts` — camera/file preparation, JPEG compression, SHA-256.
- `lib/local-history.ts`, `lib/scan-cache.ts` — bounded persistence and in-flight
  deduplication.
- `components/` — 390px-safe capture, result, and history views using shared UI.
- `tests/` — scoring, ranking, cache/zero-NIM behavior, handoff, history, shared
  mock timing, and 429/timeout/fallback coverage.
