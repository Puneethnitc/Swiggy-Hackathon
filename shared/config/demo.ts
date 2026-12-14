/**
 * Shared demo constants. Seeded values must stay in sync with
 * `supabase/seed.sql`.
 */

export const CAMPUS_PASS_LABEL = "Campus pass (demo)";

export const DEMO_CAMPUS = {
  id: "00000000-0000-4000-8000-00000000c001",
  name: "Demo Institute of Technology",
  slug: "demo-campus",
  emailDomains: [".edu", ".ac.in"],
  address: "Hostel Block A, Demo Institute of Technology, Bengaluru 560001",
  lat: 12.9716,
  lng: 77.5946,
} as const;

export const DEMO_STUDENTS = [
  {
    id: "00000000-0000-4000-8000-00000000a001",
    name: "Aarav Menon",
    email: "aarav@demo.edu",
  },
  {
    id: "00000000-0000-4000-8000-00000000a002",
    name: "Diya Sharma",
    email: "diya@demo.edu",
  },
  {
    id: "00000000-0000-4000-8000-00000000a003",
    name: "Kabir Rao",
    email: "kabir@demo.edu",
  },
  {
    id: "00000000-0000-4000-8000-00000000a004",
    name: "Meera Iyer",
    email: "meera@demo.edu",
  },
] as const;
