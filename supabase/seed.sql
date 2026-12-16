-- =============================================================================
-- local seed — the single campus students connect to.
-- Students are NOT seeded: there is no fake roster of demo users. Every user
-- creates their own account on first sign-up, and the app bridges the Campus
-- Pass cookie to a real auth user + profile row at that moment
-- (see features/feature-2/server/session.ts).
-- =============================================================================

insert into public.campuses (id, name, slug, email_domains, address, lat, lng)
values (
  '00000000-0000-4000-8000-00000000c001',
  'Institute of Technology',
  'demo-campus',
  array['.edu', '.ac.in'],
  'Hostel Block A, Institute of Technology, Bengaluru 560001',
  12.9716,
  77.5946
)
on conflict (slug) do update set
  name = excluded.name,
  email_domains = excluded.email_domains,
  address = excluded.address,
  lat = excluded.lat,
  lng = excluded.lng;