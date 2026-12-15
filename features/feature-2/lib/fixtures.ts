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
    imageUrl: "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=300&fit=crop",
    cuisines: ["North Indian", "Fast Food"],
    avgRating: 4.2,
    costForTwoPaise: 300,
    offer: "20% off above ₹249",
    areaName: "Hostel Block A",
    distanceKm: 0.4,
  },
  {
    id: "rest_biryani_junction",
    name: "Biryani Junction",
    vertical: "food",
    etaMinutes: 18,
    imageUrl: "https://images.unsplash.com/photo-1563379928-9979c7bd9c4a?w=400&h=300&fit=crop",
    cuisines: ["Biryani", "Mughlai"],
    avgRating: 4.5,
    costForTwoPaise: 420,
    offer: "Free delivery",
    areaName: "Hostel Block B",
    distanceKm: 0.7,
  },
  {
    id: "rest_wok_roll",
    name: "Wok & Roll",
    vertical: "food",
    etaMinutes: 16,
    imageUrl: "https://images.unsplash.com/photo-1527563471824-e10e0b27a019?w=400&h=300&fit=crop",
    cuisines: ["Chinese", "Fast Food"],
    avgRating: 4.1,
    costForTwoPaise: 280,
    offer: "₹50 off on first order",
    areaName: "Campus Gate",
    distanceKm: 0.5,
  },
  {
    id: "rest_chai_snacks",
    name: "Chai & Snacks",
    vertical: "food",
    etaMinutes: 12,
    imageUrl: "https://images.unsplash.com/photo-1559339352-12d044a5b895?w=400&h=300&fit=crop",
    cuisines: ["Snacks", "Beverages"],
    avgRating: 4.0,
    costForTwoPaise: 180,
    offer: "Combo meals from ₹49",
    areaName: "Hostel Block A",
    distanceKm: 0.3,
  },
];

export const DEMO_INSTAMART_STORE: StoreOption = {
  id: "store_campus_instamart",
  name: "Instamart · Campus Store",
  vertical: "instamart",
  etaMinutes: 12,
  imageUrl: "https://images.unsplash.com/photo-1556742044-3c52d6e88665?w=400&h=300&fit=crop",
  cuisines: ["Groceries", "Essentials"],
  avgRating: 4.3,
  costForTwoPaise: 250,
  offer: "Express delivery",
  areaName: "Campus Store",
  distanceKm: 0.2,
};

export const TIMER_OPTIONS = [15, 20, 30] as const;
export const DEFAULT_TIMER_MINUTES = 20;
