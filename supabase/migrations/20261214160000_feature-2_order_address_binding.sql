-- Feature 2: bind each group order to the Swiggy address chosen at creation,
-- so catalog lookup and placement use the same address instead of re-resolving
-- "the first address" at placement time. Additive only; existing rows stay null
-- and fall back to runtime address resolution.
alter table public.group_orders
  add column if not exists swiggy_address_id text;
