import type { Dish } from "@/shared/mcp/tools/types";
import { messMenuSchema } from "@/features/feature-1/lib/schema";

export const DEMO_MENU = messMenuSchema.parse({
  messName: "Hostel Mess — Curated Demo",
  day: "Today",
  meals: [
    {
      name: "Lunch",
      window: "12:30–14:30",
      items: [
        "Soya chunks curry",
        "Cabbage sabzi",
        "Dal tadka",
        "Steamed rice",
        "Tawa roti",
      ],
    },
    {
      name: "Dinner",
      window: "19:00–21:00",
      items: ["Aloo gobi", "Dal", "Steamed rice", "Tawa roti"],
    },
  ],
  confidence: 1,
});

export const DEMO_DISHES: Dish[] = [
  {
    id: "demo_messpass_dosa",
    name: "Masala Dosa",
    pricePaise: 8900,
    restaurantId: "demo_messpass_south",
    restaurantName: "Campus South Kitchen (Demo)",
    restaurantRating: 4.3,
    etaMinutes: 14,
    isVeg: true,
    isBestseller: true,
  },
  {
    id: "demo_messpass_egg_rice",
    name: "Egg Curry Rice",
    pricePaise: 9900,
    restaurantId: "demo_messpass_bowls",
    restaurantName: "Hostel Rice Bowls (Demo)",
    restaurantRating: 4.2,
    etaMinutes: 16,
    isVeg: false,
    isBestseller: false,
  },
  {
    id: "demo_messpass_paneer",
    name: "Paneer Roll",
    pricePaise: 10900,
    restaurantId: "demo_messpass_rolls",
    restaurantName: "Gate 2 Rolls (Demo)",
    restaurantRating: 4.4,
    etaMinutes: 18,
    isVeg: true,
    isBestseller: true,
  },
];
