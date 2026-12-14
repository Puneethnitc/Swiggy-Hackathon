# Feature 2 — Campus Group Orders

One shared cart per campus order: discover an open order, join, add items from a
single store, lock on a timer, split delivery in integer paise, mark a simulated
payment, and let the host place one combined Swiggy order.

Everything lives in `features/feature-2/`. The only shared-tree change is one
additive migration (`supabase/migrations/20261214140000_feature-2_cart_line_uniqueness.sql`).

## Demo path

1. Sign in on `/` with a seeded campus email and the demo OTP (`000000`).
2. Open `/group-orders` (campus discovery).
3. **Start a group order** → pick Food or Instamart, one store, a location, a
   15/20/30 minute timer, and a delivery-fee estimate.
4. In a second browser profile, open `/group-orders`, join the order, and add
   items. The first profile updates in under 2 seconds.
5. When the timer ends the server locks the cart, freezes per-member shares, and
   opens mock payments.
6. Each member taps **Mark as paid (demo)**. The host can place with a visible
   unpaid override.
7. The host taps **Place one combined order**. In mock mode Swiggy returns a
   deterministic mock order id and no real order or payment is created.

## Handoff contract

MessPass can link into this feature with:

```
/group-orders/new?storeId=&storeName=&itemId=&itemName=&price=
```

`price` is integer paise. `storeId` is required for a prefill; malformed optional
values are ignored one by one, so a partially bad URL still opens a usable form.
The prefilled item is only added when the selected store matches and the item is
in that store's catalog; otherwise the order is created without it and the UI
shows a notice. The store catalog price always wins over the handoff price.

Instamart is inferred when `storeId` starts with `store_` or `im_`; `item_*`
items infer Food.

## Stores and catalogs

Mock data comes from the shared Swiggy MCP mock wrapper:

- Food stores: `rest_campus_kitchen`, `rest_biryani_junction`, `rest_wok_roll`,
  `rest_chai_snacks` (via `searchRestaurants` + `getRestaurantMenu`).
- Instamart: `store_campus_instamart` (via `searchProducts`).
- Address: first saved address (`addr_campus_hostel_a` in mock mode).

An order is bound to exactly one store. Every add and every placement validates
that the catalog item belongs to that store; a mixed-store cart is rejected
before any Swiggy cart call. Placement also re-checks the stored snapshot price
against the current catalog and blocks placement if a price changed.

## Money rules

- All values are integer paise; no floats.
- Each member pays their own item subtotal plus an equal share of the delivery
  fee, using `shared/lib/money.ts` `splitBill`.
- `splitBill` floors the per-member fee and puts the rounding remainder on the
  host, with the invariant `sum(shares) === sum(subtotals) + delivery fee`.
- At lock time the server persists each `share_paise` onto the membership row.
  Recomputing after lock is idempotent because locked carts cannot change.
- Swiggy's real delivery fee can differ from the host's estimate. Placement shows
  a note when it does; the demo split keeps using the estimate.

## State machine and concurrency

Only these statuses are used: `OPEN`, `LOCKED`, `PLACED`, `COMPLETED`,
`CANCELLED`.

- `closes_at` is authoritative. Locking is a guarded Postgres update:
  `UPDATE ... SET status='LOCKED' WHERE id=? AND status='OPEN' AND closes_at <= now()`.
  Calling it repeatedly is safe; the second call returns `locked: false` and the
  original `locked_at` is preserved.
- Discovery and order screens also sweep expired campus orders every 15 seconds,
  so a lock happens even if no one has the detail page open.
- Item quantity changes use the additive RPC
  `feature_2_change_item_qty`, which inserts or applies a delta atomically, so two
  fast taps cannot lose a line or an increment. A unique index on
  `(order_id, user_id, catalog_item_id)` backs the upsert.
- The host is the only member who can place or cancel. Members can leave only
  while the order is open. Joining is idempotent.

## Live updates

- Browser reads use the shared Supabase browser client with a real user session,
  so campus RLS applies.
- The demo Campus Pass cookie is exchanged on the server for a Supabase session
  (`auth.admin.generateLink` + anon `verifyOtp`). No shared files change.
- Fast path: a public broadcast channel
  `feature-2:campus-orders:<campusId>` fires `changed` after each mutation.
- `postgres_changes` is subscribed as well (best effort).
- If the channel is not `SUBSCRIBED`, the UI polls every 3 seconds and shows a
  reconnect banner with a Retry button.

Known local limitation: the local Realtime build used here does not deliver
RLS-scoped `postgres_changes` events for GoTrue user tokens. Broadcast works, so
the demo stays under 2 seconds locally; polling is the visible fallback.

## Session and RLS

- Cookie → profile resolution uses the shared service client, only as a bridge.
- All privileged writes and status transitions run in feature-local server
  actions, validate the actor/campus/order server-side, and use the shared
  service client.
- Browser reads go through RLS with the minted user token.
- `SERVICE_ROLE` keys and the NVIDIA API key never reach the client.

## Mock mode

Defaults need no Swiggy or NVIDIA secrets:

- `SWIGGY_MCP_MODE=mock`
- `NVIDIA_NIM_MODE=mock`

No real payments, UPI ids, cards, or PII are collected. Payments are a single
`paid_at`/`payment_ref` update with a `demo-pay-*` reference.

## Environment

Use the repo `.env.local` (never commit it). Feature 2 needs:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
CAMPUS_PASS_COOKIE_SECRET=local-demo-cookie-secret
NEXT_PUBLIC_DEFAULT_CAMPUS_SLUG=demo-campus
```

## Run and verify

```bash
npx supabase db reset          # applies 0001 + the Feature 2 migration + seed
npm run dev                    # http://localhost:3000
npm run typecheck
npm run lint
npm test                       # shared suite
npx vitest run --config features/feature-2/vitest.config.mts
npm run build
```

The feature-local suite covers split invariants (1–12 members, deterministic
property loop), same-store/price validation, handoff parsing, lifecycle rules,
and idempotent locking against local Supabase. Locking tests skip when Supabase
env is absent.

## Decisions and trade-offs

- The delivery fee is a host-entered estimate because the mock cart is only
  created at placement. Real checkout may differ; the difference is surfaced.
- Unpaid placement uses an explicit visible checkbox rather than a schema change,
  so the frozen core migration is untouched.
- Feature tests use a feature-local Vitest config because the root config only
  includes `tests/**` and shared configs must not be edited.
- Navigation uses full-page `window.location.assign` so the feature entry can be
  statically rendered by the existing registry test without mounting the router.
