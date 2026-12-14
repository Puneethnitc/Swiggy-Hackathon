-- =============================================================================
-- 0001_init.sql — Phase 1 core schema (frozen after v0.1-shell)
-- Money is integer paise. Timestamps are UTC (timestamptz).
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------

create table public.campuses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  email_domains text[] not null default '{}',
  address text not null,
  lat double precision not null,
  lng double precision not null,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  campus_id uuid not null references public.campuses (id) on delete restrict,
  display_name text not null,
  college_email text not null,
  verified_at timestamptz,
  role text not null default 'student'
    check (role in ('student', 'host', 'admin')),
  created_at timestamptz not null default now()
);

create table public.group_orders (
  id uuid primary key default gen_random_uuid(),
  campus_id uuid not null references public.campuses (id) on delete restrict,
  host_id uuid not null references public.profiles (id) on delete cascade,
  vertical text not null check (vertical in ('food', 'instamart')),
  store_id text not null,
  store_name text not null,
  delivery_location text not null,
  delivery_fee_paise integer not null default 0
    check (delivery_fee_paise >= 0),
  status text not null default 'OPEN'
    check (status in ('OPEN', 'LOCKED', 'PLACED', 'COMPLETED', 'CANCELLED')),
  closes_at timestamptz not null,
  locked_at timestamptz,
  placed_at timestamptz,
  swiggy_order_id text,
  created_at timestamptz not null default now()
);

create index group_orders_campus_status_idx
  on public.group_orders (campus_id, status, closes_at);

create table public.group_order_members (
  order_id uuid not null references public.group_orders (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  paid_at timestamptz,
  payment_ref text,
  share_paise integer not null default 0 check (share_paise >= 0),
  primary key (order_id, user_id)
);

create table public.group_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.group_orders (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  catalog_item_id text not null,
  name text not null,
  unit_price_paise integer not null check (unit_price_paise >= 0),
  qty integer not null check (qty > 0),
  image_url text,
  created_at timestamptz not null default now()
);

create index group_order_items_order_idx
  on public.group_order_items (order_id);

create table public.menu_scans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  image_sha256 text not null,
  parsed_json jsonb not null,
  mess_score numeric(5, 2),
  created_at timestamptz not null default now(),
  unique (user_id, image_sha256)
);

create index menu_scans_user_created_idx
  on public.menu_scans (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Helpers (security definer avoids recursive RLS lookups)
-- -----------------------------------------------------------------------------

create or replace function public.current_campus_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select campus_id from public.profiles where id = auth.uid()
$$;

revoke all on function public.current_campus_id() from public;
grant execute on function public.current_campus_id() to authenticated;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------

alter table public.campuses enable row level security;
alter table public.profiles enable row level security;
alter table public.group_orders enable row level security;
alter table public.group_order_members enable row level security;
alter table public.group_order_items enable row level security;
alter table public.menu_scans enable row level security;

create policy "campuses are readable"
  on public.campuses for select
  to anon, authenticated
  using (true);

create policy "profiles readable on own campus"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or campus_id = public.current_campus_id());

create policy "insert own profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

create policy "update own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "orders readable on own campus"
  on public.group_orders for select
  to authenticated
  using (campus_id = public.current_campus_id());

create policy "host creates campus order"
  on public.group_orders for insert
  to authenticated
  with check (
    host_id = auth.uid()
    and campus_id = public.current_campus_id()
  );

-- No UPDATE/DELETE policy on group_orders: status transitions are server
-- actions using the service role, per ARCHITECTURE.md §8.2.

create policy "members readable on own campus"
  on public.group_order_members for select
  to authenticated
  using (
    exists (
      select 1
      from public.group_orders o
      where o.id = group_order_members.order_id
        and o.campus_id = public.current_campus_id()
    )
  );

create policy "join open campus order"
  on public.group_order_members for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.group_orders o
      where o.id = group_order_members.order_id
        and o.campus_id = public.current_campus_id()
        and o.status = 'OPEN'
        and o.closes_at > now()
    )
  );

create policy "update own membership"
  on public.group_order_members for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "leave open order"
  on public.group_order_members for delete
  to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1
      from public.group_orders o
      where o.id = group_order_members.order_id
        and o.status = 'OPEN'
        and o.closes_at > now()
    )
  );

create policy "items readable on own campus"
  on public.group_order_items for select
  to authenticated
  using (
    exists (
      select 1
      from public.group_orders o
      where o.id = group_order_items.order_id
        and o.campus_id = public.current_campus_id()
    )
  );

create policy "add own item to open order"
  on public.group_order_items for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1
      from public.group_orders o
      where o.id = group_order_items.order_id
        and o.campus_id = public.current_campus_id()
        and o.status = 'OPEN'
        and o.closes_at > now()
    )
  );

create policy "edit own item on open order"
  on public.group_order_items for update
  to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1
      from public.group_orders o
      where o.id = group_order_items.order_id
        and o.status = 'OPEN'
        and o.closes_at > now()
    )
  );

create policy "remove own item on open order"
  on public.group_order_items for delete
  to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1
      from public.group_orders o
      where o.id = group_order_items.order_id
        and o.status = 'OPEN'
        and o.closes_at > now()
    )
  );

create policy "read own scans"
  on public.menu_scans for select
  to authenticated
  using (user_id = auth.uid());

create policy "insert own scans"
  on public.menu_scans for insert
  to authenticated
  with check (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- Realtime
-- -----------------------------------------------------------------------------

alter table public.group_orders replica identity full;
alter table public.group_order_members replica identity full;
alter table public.group_order_items replica identity full;

alter publication supabase_realtime add table public.group_orders;
alter publication supabase_realtime add table public.group_order_members;
alter publication supabase_realtime add table public.group_order_items;
