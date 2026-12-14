import type { StoreOption } from "@/features/feature-2/lib/types";

/**
 * Demo store fixtures. IDs match shared/mcp/mock/fixtures.ts so the create
 * form, catalog, and placement validation agree in mock mode. Live mode
 * replaces the Food list through the shared search_restaurants wrapper.
 */
export const DEMO_FOOD_STORES: StoreOption[] = [
  {
    id: "rest_campus_kitchen",
    name: "Campus Kitchen",
    vertical: "food",
    etaMinutes: 14,
  },
  {
    id: "rest_biryani_junction",
    name: "Biryani Junction",
    vertical: "food",
    etaMinutes: 18,
  },
  {
    id: "rest_wok_roll",
    name: "Wok & Roll",
    vertical: "food",
    etaMinutes: 16,
  },
  {
    id: "rest_chai_snacks",
    name: "Chai & Snacks",
    vertical: "food",
    etaMinutes: 12,
  },
];

export const DEMO_INSTAMART_STORE: StoreOption = {
  id: "store_campus_instamart",
  name: "Instamart · Campus Store",
  vertical: "instamart",
  etaMinutes: 12,
};

export const TIMER_OPTIONS = [15, 20, 30] as const;
export const DEFAULT_TIMER_MINUTES = 20;
