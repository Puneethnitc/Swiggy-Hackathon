# Feature 2 — Campus Group Orders

One shared cart per campus order: discover an open order, join, add items from a
single store, lock on a timer, split delivery in integer paise, confirm each
share, and let the host place one combined Swiggy order.

Everything lives in `features/feature-2/`. The only shared-tree schema change is
one additive migration (`supabase/migrations/20261214140000_feature-2_cart_line_uniqueness.sql`).

## Architecture: our campus layer + Swiggy commerce

The feature is deliberately split into two responsibility layers:

| Campus Group Orders (this feature) | Swiggy MCP |
| --- | --- |
| Campus Pass and `campus_id` | Host's saved delivery addresses |
| Campus-filtered order discovery | Restaurant and dish discovery |
| Membership and the shared Supabase cart | Menus, prices and availability |
| Timer lock and exact paise split | One combined Food/Instamart cart |
| Member share confirmations | Final cart charges and delivery fee |
| Host controls and confirmations | Local/staging placement and tracking |

The Food integration contract is:

```text
Campus Pass → campus_id → active campus group orders

Host creates an order:
get_addresses → search_restaurants / search_menu → get_restaurant_menu

Students coordinate through this feature:
discover → join → add shared-cart items → lock → split → confirm shares

Host checks out:
update_food_cart → get_food_cart → user-visible confirmation
→ local/staging place_food_order → delivery status
```

Swiggy does not provide group ordering, campus discovery, bill splitting or
member-payment collection. This feature builds those on top of MCP's single-user
commerce primitives. Every group order remains bound to one restaurant/store,
and placement revalidates the items and prices before creating the Swiggy cart.

### Campus identity and Student Rewards

Swiggy Student Rewards may hold a student's verified college affiliation, but
the currently documented public MCP/OAuth surface does **not** expose student
status, Student Rewards membership, college name or a campus identifier. A
delivery address, coupon or ordering pattern must never be treated as proof of
enrolment.

Therefore the prototype uses **Campus Pass** to establish `campus_id` and filter
active orders. It does not claim Swiggy-verified student status. A future
Swiggy-native rollout could use Student Rewards as the campus identity provider,
with consent and an opaque campus identifier; that is a Swiggy-side dependency,
not an existing MCP capability.

### Authentication and environments

- The local commerce adapter needs no Swiggy OAuth and is the reliable
  submission fallback.
- In staging/live mode, only the host connects Swiggy to create the combined
  cart/order. Guests only need the campus identity used by this feature.
- If Student Rewards later supplies campus identity, every participating student
  would need a Swiggy-linked campus-verified identity; the host would still be
  the account used for final checkout.
- Production UPI, real member settlement and production order placement are not
  required for the hackathon prototype.

For live calls, resolve the address first, pass its `addressId` through
restaurant/menu/cart calls, use relevant non-empty search queries, avoid
unnecessary parallel catalog fan-out, and cache low-churn reads. Confirm the
final cart with the host, never blindly retry order placement, respect the
Builders Club ₹1000 order cap, and do not poll tracking faster than documented.

## Product walkthrough

1. Sign in on `/` with a seeded campus email and access code `000000`.
2. Open `/group-orders` for campus discovery.
3. Select **Start a group order** → pick Food or Instamart, one store, a
   location, a 15/20/30 minute timer, and a delivery-fee estimate.
4. Optionally search Swiggy dishes and select one to prefill its restaurant and
   item.
5. In a second browser profile, open `/group-orders`, join the order, and add
   items. The first profile updates in under 2 seconds.
6. When the timer ends the server locks the cart, freezes per-member shares, and
   opens share confirmation.
7. Each member selects **Confirm my share**. The host can place with a visible
   override for unconfirmed shares.
8. The host selects **Place one combined order**. The local adapter returns a
   deterministic order reference; no real external order or payment is created.

## Handoff contract

Other features can link into this feature with:

```text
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

Local fixture data comes from the shared Swiggy MCP adapter:

- Food stores: `rest_campus_kitchen`, `rest_biryani_junction`, `rest_wok_roll`,
  `rest_chai_snacks` (via one address-scoped `searchRestaurants` call plus
  `getRestaurantMenu`).
- Dish search in the create form uses `search_menu`; picking a result prefills
  its restaurant and item.
- Instamart: `store_campus_instamart` (via one non-empty `searchProducts` call).
- Address: first saved address (`addr_campus_hostel_a` locally). The create form
  loads it through `get_addresses` and passes its id to catalog calls.

An order is bound to exactly one store. Every add and every placement validates
that the catalog item belongs to that store; a mixed-store cart is rejected
before any Swiggy cart call. Placement also re-checks the stored snapshot price
against the current catalog and blocks placement if a price changed.

Before placement, the server updates the external cart and reads it back with
`get_food_cart` or `get_cart`, checking the confirmed total and quantity.

## Money rules

- All values are integer paise; no floats.
- Each member pays their own item subtotal plus an equal share of the delivery
  fee, using `shared/lib/money.ts` `splitBill`.
- `splitBill` floors the per-member fee and puts the rounding remainder on the
  host, with the invariant `sum(shares) === sum(subtotals) + delivery fee`.
- At lock time the server persists each `share_paise` onto the membership row.
  Recomputing after lock is idempotent because locked carts cannot change.
- Swiggy's final delivery fee can differ from the host's estimate. Placement
  shows a note when it does; the current split keeps using the estimate.

## State machine and concurrency

Only these statuses are used: `OPEN`, `LOCKED`, `PLACED`, `COMPLETED`,
`CANCELLED`.

- `closes_at` is authoritative. Locking is a guarded Postgres update:
  `UPDATE ... SET status='LOCKED' WHERE id=? AND status='OPEN' AND closes_at <= now()`.
  Calling it repeatedly is safe; the second call returns `locked: false` and the
  original `locked_at` is preserved.
- Discovery and order screens also sweep expired campus orders every 15 seconds,
  so a lock happens even if no one has the detail page open.
- Item quantity changes use the additive RPC `feature_2_change_item_qty`, which
  inserts or applies a delta atomically. A unique index on
  `(order_id, user_id, catalog_item_id)` backs the upsert.
- The host is the only member who can place or cancel. Members can leave only
  while the order is open. Joining is idempotent.

## Live updates

- Browser reads use the shared Supabase browser client with a real user session,
  so campus RLS applies.
- The Campus Pass cookie is exchanged on the server for a Supabase session
  (`auth.admin.generateLink` + anon `verifyOtp`). No shared session files change.
- Fast path: a public broadcast channel
  `feature-2:campus-orders:<campusId>` fires `changed` after each mutation.
- `postgres_changes` is subscribed as well (best effort).
- If the channel is not `SUBSCRIBED`, the UI polls every 3 seconds and shows a
  reconnect banner with a Retry button.

Known local limitation: the local Realtime build used here does not deliver
RLS-scoped `postgres_changes` events for GoTrue user tokens. Broadcast keeps the
prototype under 2 seconds locally; polling is the visible fallback.

## Delivery tracking

Placed orders read Food delivery status or Instamart tracking through the shared
wrappers. Only campus members can read tracking. The UI polls every 15 seconds
and stops after a delivered or cancelled result.

## Session and RLS

- Cookie → profile resolution uses the shared service client, only as a bridge.
- All privileged writes and status transitions run in feature-local server
  actions, validate the actor/campus/order server-side, and use the shared
  service client.
- Browser reads go through RLS with the minted user token.
- Service-role keys and the NVIDIA API key never reach the client.

## Local commerce adapter

The default environment needs no Swiggy or NVIDIA secrets:

```text
SWIGGY_MCP_MODE=mock
NVIDIA_NIM_MODE=mock
```

These are technical configuration values, not customer-facing labels. The local
adapter returns deterministic fixture data and order ids. The UI formats those
ids as customer-facing order references; no live Swiggy order is implied.

Share confirmation only updates `paid_at` and a `share-*` reference. No UPI ids,
cards or real payments are collected.

## Environment

Use the repo `.env.local` (never commit it). Feature 2 needs:

```text
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
CAMPUS_PASS_COOKIE_SECRET=local-campus-secret
NEXT_PUBLIC_DEFAULT_CAMPUS_SLUG=demo-campus
```

## Food for Thought 2.0 submission plan

The [challenge](https://www.foodforthoughtchallenge.in/) weights the business
case at **70%** and the prototype at **30%**. MCP usage is one part of the
prototype evaluation. Production readiness and a real paid order are not
required.

The submission stays focused:

1. **Food-first core journey.** Use one coherent Campus Group Orders story in
   the video. Instamart remains supporting functionality, not a second idea.
2. **Primary research is mandatory.** Validate coordination, fee-splitting,
   campus discovery and host collection problems with real campus research.
   Never invent survey results.
3. **Business case:** up to five slides covering campus insight, solution, user
   journey, measurable business impact, and a costed pilot/scale plan.
4. **Prototype video:** two students discover/join/add, the cart locks, shares
   freeze, members confirm, and the host places one combined order. The product
   UI stays clean; environment-specific behavior remains documented here.
5. **Optional staging track:** host OAuth and real staging reads/cart calls are
   a timeboxed enhancement, not a blocker for research, slides or video.
6. **Submission controls:** prepare the business-case PDF and accessible video
   link before **22 December 2026, 11:59 pm IST**. Keep the repository private
   and the video unlisted; public sharing requires prior Swiggy approval.

Remaining engineering effort is subordinate to the research, business case and
video. Do not add Dineout, Scenes, production payments or extra MCP tools merely
to increase the tool count.

## Improvement plan

### Phase 1 — prototype polish

- [ ] Split placement into **review final Swiggy cart** and **confirm combined
  order**, so the host sees external items, charges and total before placement.
- [ ] Compare confirmed carts line-by-line (store, item/SKU and quantity), not
  only by aggregate total and quantity.
- [ ] Return only the selected address to the browser and persist the order's
  address binding instead of returning every saved address.
- [ ] Schedule the next tracking request only after the previous request
  completes, preventing overlapping slow polls.
- [ ] Add wrapper-level tests proving exact `addressId`/query arguments and
  placement tests for mismatched confirmed carts.
- [ ] Add a compact group summary: member count, collection progress, per-person
  savings and final pickup point.
- [ ] Recheck the complete 390px journey, keyboard focus, disabled states and
  recovery after a failed catalog/cart call.

### Phase 2 — validation and product strength

- [ ] Run student interviews and a small group-order concept test; use the
  results to refine campus discovery, timer defaults and share confirmation.
- [ ] Measure group completion rate, members/order, basket size, delivery cost
  per student and host collection failures during a one-campus pilot.
- [ ] Add shareable order links as a fallback to campus discovery, while keeping
  campus authorization server-side.
- [ ] Evaluate coupon/threshold benefits only if campus research identifies them
  as a real student need.

### Phase 3 — staging and live readiness

- [ ] Add host-only Swiggy OAuth against staging and verify `get_addresses`
  before enabling the remaining live calls.
- [ ] Filter restaurants to documented open availability and handle menu
  variants/add-ons before live cart placement.
- [ ] Enforce the Builders Club ₹1000 cap, explicit payment selection,
  `PENDING_PAYMENT`, confirmation and check-before-retry behavior.
- [ ] Replace the fixed Instamart tracking coordinates with the documented
  address-aware status flow.
- [ ] Add correlation ids, latency/error metrics, token-refresh handling and a
  support runbook without logging address bodies or tokens.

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
idempotent locking against local Supabase, and MCP catalog mappings. Locking
tests skip when Supabase env is absent.

## Decisions and trade-offs

- The delivery fee is a host-entered estimate because the external cart is only
  created at placement. Final checkout may differ; the difference is surfaced.
- Unconfirmed placement uses an explicit visible checkbox rather than a schema
  change, so the frozen core migration is untouched.
- Feature tests use a feature-local Vitest config because the root config only
  includes `tests/**` and shared configs must not be edited.
- Navigation uses full-page `window.location.assign` so the feature entry can be
  statically rendered by the existing registry test without mounting the router.
