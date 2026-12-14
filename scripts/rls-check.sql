-- =============================================================================
-- RLS verification: run with psql against the local Supabase database.
--   psql "$DB_URL" -f scripts/rls-check.sql
-- Creates a second campus + student inside a transaction, then asserts that
-- the seeded student can only see their own campus. Rolls everything back.
-- =============================================================================

begin;

insert into public.campuses (id, name, slug, email_domains, address, lat, lng)
values (
  '00000000-0000-4000-8000-00000000c002',
  'Other Campus',
  'other-campus',
  array['.edu'],
  'Somewhere else',
  13.0,
  77.0
);

insert into auth.users (
  instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values (
  '00000000-0000-0000-0000-000000000000',
  '00000000-0000-4000-8000-00000000b001',
  'authenticated',
  'authenticated',
  'outsider@other.edu',
  now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{}'::jsonb,
  now(),
  now()
);

insert into public.profiles (id, campus_id, display_name, college_email, verified_at, role)
values (
  '00000000-0000-4000-8000-00000000b001',
  '00000000-0000-4000-8000-00000000c002',
  'Outsider',
  'outsider@other.edu',
  now(),
  'student'
);

insert into public.group_orders (
  id, campus_id, host_id, vertical, store_id, store_name,
  delivery_location, delivery_fee_paise, status, closes_at
)
values
  (
    '00000000-0000-4000-8000-00000000d001',
    '00000000-0000-4000-8000-00000000c001',
    '00000000-0000-4000-8000-00000000a001',
    'food',
    'rest_campus_kitchen',
    'Campus Kitchen',
    'Hostel Block A',
    2500,
    'OPEN',
    now() + interval '20 minutes'
  ),
  (
    '00000000-0000-4000-8000-00000000d002',
    '00000000-0000-4000-8000-00000000c002',
    '00000000-0000-4000-8000-00000000b001',
    'food',
    'rest_other',
    'Other Kitchen',
    'Other Hostel',
    2500,
    'OPEN',
    now() + interval '20 minutes'
  );

set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-00000000a001","role":"authenticated"}',
  true
);

do $$
declare
  visible_orders integer;
  foreign_orders integer;
  visible_profiles integer;
  foreign_profiles integer;
begin
  select count(*) into visible_orders from public.group_orders;
  select count(*) into foreign_orders
    from public.group_orders
    where campus_id = '00000000-0000-4000-8000-00000000c002';
  select count(*) into visible_profiles from public.profiles;
  select count(*) into foreign_profiles
    from public.profiles
    where campus_id = '00000000-0000-4000-8000-00000000c002';

  if visible_orders <> 1 then
    raise exception 'expected 1 visible order, got %', visible_orders;
  end if;
  if foreign_orders <> 0 then
    raise exception 'cross-campus order leaked (% rows)', foreign_orders;
  end if;
  if foreign_profiles <> 0 then
    raise exception 'cross-campus profile leaked (% rows)', foreign_profiles;
  end if;

  begin
    insert into public.group_orders (
      campus_id, host_id, vertical, store_id, store_name,
      delivery_location, delivery_fee_paise, status, closes_at
    )
    values (
      '00000000-0000-4000-8000-00000000c002',
      '00000000-0000-4000-8000-00000000a001',
      'food',
      'rest_other',
      'Other Kitchen',
      'Other Hostel',
      2500,
      'OPEN',
      now() + interval '20 minutes'
    );
    raise exception 'cross-campus insert was allowed';
  exception
    when insufficient_privilege then
      raise notice 'cross-campus insert denied by RLS (expected)';
  end;

  raise notice 'RLS OK: visible_orders=%, foreign_orders=%, visible_profiles=%',
    visible_orders, foreign_orders, visible_profiles;
end $$;

rollback;
