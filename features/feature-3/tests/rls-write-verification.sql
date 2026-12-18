-- =============================================================================
-- Feature 3 RLS write verification.
--
-- Run against the local Supabase database:
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
--     -v ON_ERROR_STOP=1 -f features/feature-3/tests/rls-write-verification.sql
--
-- Creates two local demo identities inside a transaction. The attacker identity
-- proves it cannot SELECT, INSERT, UPDATE, or DELETE another user's feature3
-- rows while acting as `authenticated` with a JWT subject claim. Everything is
-- rolled back at the end; no service-role result is used as proof of RLS.
-- =============================================================================

begin;

insert into auth.users (
  instance_id, id, aud, role, email, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    '00000000-0000-4000-8000-00000000e001',
    'authenticated',
    'authenticated',
    'rls-victim@nitc.ac.in',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '00000000-0000-4000-8000-00000000e002',
    'authenticated',
    'authenticated',
    'rls-attacker@nitc.ac.in',
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{}'::jsonb,
    now(),
    now()
  );

insert into public.profiles (id, campus_id, display_name, college_email, verified_at, role)
values
  (
    '00000000-0000-4000-8000-00000000e001',
    '00000000-0000-4000-8000-00000000c001',
    'RLS Victim',
    'rls-victim@nitc.ac.in',
    now(),
    'student'
  ),
  (
    '00000000-0000-4000-8000-00000000e002',
    '00000000-0000-4000-8000-00000000c001',
    'RLS Attacker',
    'rls-attacker@nitc.ac.in',
    now(),
    'student'
  );

-- Victim-owned rows (the feature3 profile is added after the INSERT denial test).
insert into public.feature3_meal_logs (id, user_id, meal_slot, source)
values (
  '00000000-0000-4000-8000-00000000f001',
  '00000000-0000-4000-8000-00000000e001',
  'lunch',
  'manual'
);

insert into public.feature3_meal_items (user_id, meal_log_id, name, quantity_text)
values (
  '00000000-0000-4000-8000-00000000e001',
  '00000000-0000-4000-8000-00000000f001',
  'RLS test item',
  '1 serving'
);

insert into public.feature3_threads (id, user_id)
values (
  '00000000-0000-4000-8000-00000000f002',
  '00000000-0000-4000-8000-00000000e001'
);

insert into public.feature3_messages (user_id, thread_id, role, content)
values (
  '00000000-0000-4000-8000-00000000e001',
  '00000000-0000-4000-8000-00000000f002',
  'user',
  'RLS test message'
);

insert into public.feature3_recommendations (user_id, vertical, external_id, name)
values (
  '00000000-0000-4000-8000-00000000e001',
  'food',
  'rls-test',
  'RLS test recommendation'
);

insert into public.feature3_external_orders (
  user_id, vertical, external_order_id, ordered_at
)
values (
  '00000000-0000-4000-8000-00000000e001',
  'food',
  'rls-test',
  now()
);

insert into public.feature3_notifications (
  user_id, dedupe_key, kind, title, body
)
values (
  '00000000-0000-4000-8000-00000000e001',
  'rls-test',
  'reminder',
  'RLS test',
  'RLS test notification'
);

create function pg_temp.assert_insert_denied(label text, statement text)
returns void
language plpgsql
as $$
begin
  execute statement;
  raise exception '% was allowed', label;
exception
  when insufficient_privilege then
    raise notice '% denied by RLS (expected)', label;
end;
$$;

select set_config(
  'request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-00000000e002","role":"authenticated"}',
  true
);
set local role authenticated;

-- INSERT with another user's user_id must be denied on every table.
do $$
begin
  perform pg_temp.assert_insert_denied(
    'feature3_profiles insert',
    $sql$insert into public.feature3_profiles (user_id)
      values ('00000000-0000-4000-8000-00000000e001')$sql$
  );
  perform pg_temp.assert_insert_denied(
    'feature3_meal_logs insert',
    $sql$insert into public.feature3_meal_logs (user_id, meal_slot, source)
      values (
        '00000000-0000-4000-8000-00000000e001',
        'lunch',
        'manual'
      )$sql$
  );
  perform pg_temp.assert_insert_denied(
    'feature3_meal_items insert',
    $sql$insert into public.feature3_meal_items
      (user_id, meal_log_id, name, quantity_text)
      values (
        '00000000-0000-4000-8000-00000000e001',
        '00000000-0000-4000-8000-00000000f001',
        'RLS test item',
        '1 serving'
      )$sql$
  );
  perform pg_temp.assert_insert_denied(
    'feature3_threads insert',
    $sql$insert into public.feature3_threads (user_id)
      values ('00000000-0000-4000-8000-00000000e001')$sql$
  );
  perform pg_temp.assert_insert_denied(
    'feature3_messages insert',
    $sql$insert into public.feature3_messages (user_id, thread_id, role, content)
      values (
        '00000000-0000-4000-8000-00000000e001',
        '00000000-0000-4000-8000-00000000f002',
        'user',
        'RLS test message'
      )$sql$
  );
  perform pg_temp.assert_insert_denied(
    'feature3_recommendations insert',
    $sql$insert into public.feature3_recommendations
      (user_id, vertical, external_id, name)
      values (
        '00000000-0000-4000-8000-00000000e001',
        'food',
        'rls-test',
        'RLS test recommendation'
      )$sql$
  );
  perform pg_temp.assert_insert_denied(
    'feature3_external_orders insert',
    $sql$insert into public.feature3_external_orders
      (user_id, vertical, external_order_id, ordered_at)
      values (
        '00000000-0000-4000-8000-00000000e001',
        'food',
        'rls-test',
        now()
      )$sql$
  );
  perform pg_temp.assert_insert_denied(
    'feature3_notifications insert',
    $sql$insert into public.feature3_notifications
      (user_id, dedupe_key, kind, title, body)
      values (
        '00000000-0000-4000-8000-00000000e001',
        'rls-test',
        'reminder',
        'RLS test',
        'RLS test notification'
      )$sql$
  );
end $$;

-- Add the victim's feature3 profile so SELECT/UPDATE/DELETE cover all 8 tables.
reset role;
insert into public.feature3_profiles (user_id)
values ('00000000-0000-4000-8000-00000000e001');
set local role authenticated;

do $$
declare
  table_name text;
  visible_rows integer;
  affected_rows integer;
begin
  foreach table_name in array array[
    'feature3_profiles',
    'feature3_meal_logs',
    'feature3_meal_items',
    'feature3_threads',
    'feature3_messages',
    'feature3_recommendations',
    'feature3_external_orders',
    'feature3_notifications'
  ]
  loop
    execute format(
      'select count(*) from public.%I where user_id = %L',
      table_name,
      '00000000-0000-4000-8000-00000000e001'
    )
    into visible_rows;
    if visible_rows <> 0 then
      raise exception '% leaked % row(s) to another user', table_name, visible_rows;
    end if;

    execute format(
      'update public.%I set user_id = user_id where user_id = %L',
      table_name,
      '00000000-0000-4000-8000-00000000e001'
    );
    get diagnostics affected_rows = row_count;
    if affected_rows <> 0 then
      raise exception '% allowed another user to update % row(s)', table_name, affected_rows;
    end if;

    execute format(
      'delete from public.%I where user_id = %L',
      table_name,
      '00000000-0000-4000-8000-00000000e001'
    );
    get diagnostics affected_rows = row_count;
    if affected_rows <> 0 then
      raise exception '% allowed another user to delete % row(s)', table_name, affected_rows;
    end if;
  end loop;

  raise notice 'RLS write verification OK: cross-user SELECT/INSERT/UPDATE/DELETE denied on all feature3 tables';
end $$;

rollback;
