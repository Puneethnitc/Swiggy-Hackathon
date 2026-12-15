# Feature 2 — Improvement Plan (Swiggy-style UX using full MCP power)

Goal: Make the Campus Group Orders prototype look and feel like Swiggy itself,
using the full data the shared Swiggy MCP wrappers already return. The campus
layer (discovery, membership, split, lock, confirm) stays ours; the commerce
layer (restaurants, menus, items, cart, placement, tracking) comes from MCP.

## What MCP already gives us (unused today)

- **Restaurants:** image, cuisines, rating, cost for two, eta, offer, area, distance
- **Dishes:** image, description, veg/best-seller badge, category, restaurant id/name
- **Cart lines:** item image, name, qty, unit price, line total
- **Cart totals:** item total, delivery fee, grand total
- **Tracking:** status text, eta, delivered/cancelled, delivery by, poll interval

## Phase A — Swiggy-style restaurant discovery ✅ DONE

Replace the plain `<select>` store picker with Swiggy-style restaurant cards:
- Image, name, cuisines, rating, cost for two, eta, offer tag
- Tap a card to select the restaurant (bound store for the order)
- Keep Instamart as a simple store card

Files: `features/feature-2/lib/types.ts`, `features/feature-2/server/catalog.ts`,
`features/feature-2/components/create-order.tsx`,
`features/feature-2/components/RestaurantCard.tsx`

## Phase B — Swiggy-style menu browsing ✅ DONE

Sectioned menu with item cards: image, name, price, description, veg badge,
best-seller tag, `+` to add to shared cart, qty stepper after adding.
Members add to the host's bound store cart. Dish search prefill retained.

Files: `features/feature-2/lib/types.ts`, `features/feature-2/server/catalog.ts`,
`features/feature-2/components/MenuItemCard.tsx`,
`features/feature-2/components/catalog-sheet.tsx`,
`features/feature-2/components/order-detail.tsx`

## Phase C — Cart drawer & checkout review ✅ DONE

Bottom-sheet cart drawer with added items, images, qty adjusters (+/-),
item subtotal, delivery fee, grand total breakdown. "View cart" button on
order detail page opens the drawer. Checkout button closes drawer; host uses
the existing review→confirm placement flow on the main page.

Files: `features/feature-2/components/CartDrawer.tsx`,
`features/feature-2/components/order-detail.tsx`

## Phase D — Swiggy-style tracking ✅ DONE

TrackingStepper: order confirmed → preparing → picked up → out for delivery → delivered.
Infers step from MCP statusText/etaText/delivered/cancelled. Visual timeline with
done/active/pending states. ETA card when out for delivery, delivery time card
when delivered.

Files: `features/feature-2/components/TrackingStepper.tsx`,
`features/feature-2/components/order-detail.tsx`

## Phase E — Live OAuth (core done, hardening remaining)

OAuth connect endpoint + callback + host connect button are built. To go fully
live for the jury, still needed:

- [ ] ₹1000 Builders Club cap enforcement server-side before placement
- [ ] Payment method selection before place_food_order/checkout
- [ ] PENDING_PAYMENT status handling
- [ ] Set SWIGGY_OAUTH_CLIENT_ID + SWIGGY_TOKEN_ENCRYPTION_KEY in .env.local
- [ ] Test end-to-end with real Swiggy staging credentials

Files: `app/api/auth/swiggy/connect/route.ts`, `features/feature-2/lib/types.ts`,
`features/feature-2/server/actions.ts`, `features/feature-2/components/create-order.tsx`,
`features/feature-2/components/order-detail.tsx`

## Non-goals for prototype

- Dineout, Scenes, production UPI, real member settlement, variants/add-ons
- These need live Swiggy capabilities beyond the current wrapper surface.
