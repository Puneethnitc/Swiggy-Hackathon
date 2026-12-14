-- =============================================================================
-- demo seed — one campus + four fictional students
-- Student passwords are for local Supabase only; the app uses the Campus Pass
-- demo gate, not Supabase email login.
-- =============================================================================

insert into public.campuses (id, name, slug, email_domains, address, lat, lng)
values (
  '00000000-0000-4000-8000-00000000c001',
  'Demo Institute of Technology',
  'demo-campus',
  array['.edu', '.ac.in'],
  'Hostel Block A, Demo Institute of Technology, Bengaluru 560001',
  12.9716,
  77.5946
)
on conflict (slug) do update set
  name = excluded.name,
  email_domains = excluded.email_domains,
  address = excluded.address,
  lat = excluded.lat,
  lng = excluded.lng;

insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
)
values
  (
    '00000000-0000-0000-0000-000000000000',
    '00000000-0000-4000-8000-00000000a001',
    'authenticated',
    'authenticated',
    'aarav@demo.edu',
    crypt('demo-pass-123', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Aarav Menon"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '00000000-0000-4000-8000-00000000a002',
    'authenticated',
    'authenticated',
    'diya@demo.edu',
    crypt('demo-pass-123', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Diya Sharma"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '00000000-0000-4000-8000-00000000a003',
    'authenticated',
    'authenticated',
    'kabir@demo.edu',
    crypt('demo-pass-123', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Kabir Rao"}'::jsonb,
    now(),
    now()
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    '00000000-0000-4000-8000-00000000a004',
    'authenticated',
    'authenticated',
    'meera@demo.edu',
    crypt('demo-pass-123', gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"display_name":"Meera Iyer"}'::jsonb,
    now(),
    now()
  )
on conflict (id) do nothing;

-- GoTrue scans these token columns into strings; NULL breaks password login.
update auth.users
set confirmation_token = '',
    recovery_token = '',
    email_change_token_new = '',
    email_change = '',
    email_change_token_current = '',
    phone_change = '',
    phone_change_token = '',
    reauthentication_token = ''
where email like '%@demo.edu';

insert into auth.identities (
  provider_id,
  user_id,
  identity_data,
  provider,
  last_sign_in_at,
  created_at,
  updated_at
)
values
  (
    '00000000-0000-4000-8000-00000000a001',
    '00000000-0000-4000-8000-00000000a001',
    '{"sub":"00000000-0000-4000-8000-00000000a001","email":"aarav@demo.edu","email_verified":true}'::jsonb,
    'email',
    now(),
    now(),
    now()
  ),
  (
    '00000000-0000-4000-8000-00000000a002',
    '00000000-0000-4000-8000-00000000a002',
    '{"sub":"00000000-0000-4000-8000-00000000a002","email":"diya@demo.edu","email_verified":true}'::jsonb,
    'email',
    now(),
    now(),
    now()
  ),
  (
    '00000000-0000-4000-8000-00000000a003',
    '00000000-0000-4000-8000-00000000a003',
    '{"sub":"00000000-0000-4000-8000-00000000a003","email":"kabir@demo.edu","email_verified":true}'::jsonb,
    'email',
    now(),
    now(),
    now()
  ),
  (
    '00000000-0000-4000-8000-00000000a004',
    '00000000-0000-4000-8000-00000000a004',
    '{"sub":"00000000-0000-4000-8000-00000000a004","email":"meera@demo.edu","email_verified":true}'::jsonb,
    'email',
    now(),
    now(),
    now()
  )
on conflict (provider_id, provider) do nothing;

insert into public.profiles (
  id,
  campus_id,
  display_name,
  college_email,
  verified_at,
  role
)
values
  (
    '00000000-0000-4000-8000-00000000a001',
    '00000000-0000-4000-8000-00000000c001',
    'Aarav Menon',
    'aarav@demo.edu',
    now(),
    'student'
  ),
  (
    '00000000-0000-4000-8000-00000000a002',
    '00000000-0000-4000-8000-00000000c001',
    'Diya Sharma',
    'diya@demo.edu',
    now(),
    'student'
  ),
  (
    '00000000-0000-4000-8000-00000000a003',
    '00000000-0000-4000-8000-00000000c001',
    'Kabir Rao',
    'kabir@demo.edu',
    now(),
    'student'
  ),
  (
    '00000000-0000-4000-8000-00000000a004',
    '00000000-0000-4000-8000-00000000c001',
    'Meera Iyer',
    'meera@demo.edu',
    now(),
    'student'
  )
on conflict (id) do update set
  campus_id = excluded.campus_id,
  display_name = excluded.display_name,
  college_email = excluded.college_email,
  verified_at = excluded.verified_at;
