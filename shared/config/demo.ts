/**
 * Shared demo constants. Seeded values must stay in sync with
 * `supabase/seed.sql`.
 */

export const CAMPUS_PASS_LABEL = "Campus Pass";

export const DEMO_CAMPUS = {
  id: "00000000-0000-4000-8000-00000000c001",
  name: "Your Campus",
  slug: "demo-campus",
  emailDomains: [".edu", ".ac.in"],
  address: "Hostel Block A, Your Campus",
  lat: 12.9716,
  lng: 77.5946,
} as const;


