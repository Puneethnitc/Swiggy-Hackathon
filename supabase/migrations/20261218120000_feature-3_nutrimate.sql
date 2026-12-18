-- =============================================================================
-- Feature 3 — Swiggy NutriMate additive schema
-- All personal rows are user-scoped and protected by auth.uid() RLS.
-- Money is integer paise. Timestamps are UTC (timestamptz).
-- =============================================================================

create table if not exists public.feature3_profiles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  age integer check (age is null or (age >= 10 and age <= 120)),
  height_cm numeric(5, 1) check (height_cm is null or (height_cm >= 80 and height_cm <= 250)),
  weight_kg numeric(5, 1) check (weight_kg is null or (weight_kg >= 25 and weight_kg <= 350)),
  sex text not null default 'unspecified'
    check (sex in ('female', 'male', 'unspecified')),
  diet text not null default 'vegetarian'
    check (diet in ('vegetarian', 'eggetarian', 'vegan', 'non_vegetarian')),
  allergies text[] not null default '{}',
  restrictions text[] not null default '{}',
  goal text not null default 'maintain'
    check (goal in ('lose_fat', 'maintain', 'gain_muscle', 'general_health')),
  activity_level text not null default 'moderate'
    check (activity_level in ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  mess_available boolean not null default true,
  daily_budget_paise integer not null default 15000
    check (daily_budget_paise >= 0),
  monthly_budget_paise integer not null default 450000
    check (monthly_budget_paise >= 0),
  target_calories numeric(8, 1),
  target_protein_g numeric(7, 1),
  target_carbs_g numeric(7, 1),
  target_fat_g numeric(7, 1),
  targets_source text not null default 'estimated'
    check (targets_source in ('estimated', 'user_override')),
  targets_updated_at timestamptz,
  health_data_consent boolean not null default false,
  notification_opt_in boolean not null default false,
  order_history_import_opt_in boolean not null default false,
  photo_storage_opt_in boolean not null default false,
  quiet_hours_start integer not null default 22
    check (quiet_hours_start >= 0 and quiet_hours_start <= 23),
  quiet_hours_end integer not null default 7
    check (quiet_hours_end >= 0 and quiet_hours_end <= 23),
  daily_notification_cap integer not null default 3
    check (daily_notification_cap >= 0 and daily_notification_cap <= 20),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.feature3_meal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  consumed_at timestamptz not null default now(),
  meal_slot text not null
    check (meal_slot in ('breakfast', 'lunch', 'dinner', 'snack', 'other')),
  source text not null
    check (source in ('photo', 'text', 'swiggy_order', 'manual')),
  input_text text,
  image_sha256 text,
  is_mess_meal boolean not null default false,
  calories numeric(8, 1) not null default 0 check (calories >= 0),
  protein_g numeric(7, 1) not null default 0 check (protein_g >= 0),
  carbs_g numeric(7, 1) not null default 0 check (carbs_g >= 0),
  fat_g numeric(7, 1) not null default 0 check (fat_g >= 0),
  spend_paise integer not null default 0 check (spend_paise >= 0),
  estimation_quality text not null default 'medium'
    check (estimation_quality in ('high', 'medium', 'low')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists feature3_meal_logs_user_consumed_idx
  on public.feature3_meal_logs (user_id, consumed_at desc);

create table if not exists public.feature3_meal_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  meal_log_id uuid not null references public.feature3_meal_logs (id) on delete cascade,
  name text not null,
  quantity_text text not null,
  quantity numeric(8, 2) not null default 1 check (quantity > 0),
  unit text not null default 'serving',
  calories numeric(8, 1) not null default 0 check (calories >= 0),
  protein_g numeric(7, 1) not null default 0 check (protein_g >= 0),
  carbs_g numeric(7, 1) not null default 0 check (carbs_g >= 0),
  fat_g numeric(7, 1) not null default 0 check (fat_g >= 0),
  composition_key text,
  nutrition_source text not null default 'ai_estimate'
    check (nutrition_source in ('reference_estimate', 'ai_estimate', 'label_data', 'user_entered')),
  confidence numeric(4, 3) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  price_paise integer not null default 0 check (price_paise >= 0),
  created_at timestamptz not null default now()
);

create index if not exists feature3_meal_items_log_idx
  on public.feature3_meal_items (meal_log_id);

create table if not exists public.feature3_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null default 'NutriMate chat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists feature3_threads_user_updated_idx
  on public.feature3_threads (user_id, updated_at desc);

create table if not exists public.feature3_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  thread_id uuid not null references public.feature3_threads (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  structured_payload jsonb,
  created_at timestamptz not null default now()
);

create index if not exists feature3_messages_thread_idx
  on public.feature3_messages (thread_id, created_at);

create table if not exists public.feature3_recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  message_id uuid references public.feature3_messages (id) on delete set null,
  vertical text not null check (vertical in ('food', 'instamart', 'dineout')),
  external_id text not null,
  name text not null,
  price_paise integer check (price_paise is null or price_paise >= 0),
  nutrition_estimate jsonb,
  score numeric(8, 3) not null default 0,
  reasons text[] not null default '{}',
  live_payload jsonb,
  fetched_at timestamptz not null default now()
);

create index if not exists feature3_recommendations_user_idx
  on public.feature3_recommendations (user_id, fetched_at desc);

create table if not exists public.feature3_external_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  vertical text not null check (vertical in ('food', 'instamart')),
  external_order_id text not null,
  ordered_at timestamptz not null,
  total_paise integer not null default 0 check (total_paise >= 0),
  payload jsonb,
  synced_at timestamptz not null default now(),
  unique (user_id, vertical, external_order_id)
);

create table if not exists public.feature3_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  dedupe_key text not null,
  kind text not null,
  title text not null,
  body text not null,
  payload jsonb,
  status text not null default 'unread'
    check (status in ('unread', 'read', 'dismissed')),
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (user_id, dedupe_key)
);

create index if not exists feature3_notifications_user_created_idx
  on public.feature3_notifications (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- RLS — every personal row is protected by auth.uid() = user_id
-- -----------------------------------------------------------------------------

alter table public.feature3_profiles enable row level security;
alter table public.feature3_meal_logs enable row level security;
alter table public.feature3_meal_items enable row level security;
alter table public.feature3_threads enable row level security;
alter table public.feature3_messages enable row level security;
alter table public.feature3_recommendations enable row level security;
alter table public.feature3_external_orders enable row level security;
alter table public.feature3_notifications enable row level security;

drop policy if exists "feature3 profiles own row" on public.feature3_profiles;
create policy "feature3 profiles own row"
  on public.feature3_profiles for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "feature3 meal logs own rows" on public.feature3_meal_logs;
create policy "feature3 meal logs own rows"
  on public.feature3_meal_logs for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "feature3 meal items own rows" on public.feature3_meal_items;
create policy "feature3 meal items own rows"
  on public.feature3_meal_items for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "feature3 threads own rows" on public.feature3_threads;
create policy "feature3 threads own rows"
  on public.feature3_threads for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "feature3 messages own rows" on public.feature3_messages;
create policy "feature3 messages own rows"
  on public.feature3_messages for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "feature3 recommendations own rows" on public.feature3_recommendations;
create policy "feature3 recommendations own rows"
  on public.feature3_recommendations for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "feature3 external orders own rows" on public.feature3_external_orders;
create policy "feature3 external orders own rows"
  on public.feature3_external_orders for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "feature3 notifications own rows" on public.feature3_notifications;
create policy "feature3 notifications own rows"
  on public.feature3_notifications for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
