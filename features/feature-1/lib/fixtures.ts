import type { Dish } from "@/shared/mcp/tools/types";
import { messMenuSchema, type MessMenu } from "@/features/feature-1/lib/schema";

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

const MOCK_VARIATIONS: MessMenu[] = [
  messMenuSchema.parse({
    messName: "Hostel Block B — Demo",
    day: "Today",
    meals: [
      {
        name: "Lunch",
        window: "12:30–14:30",
        items: ["Rice", "Dal", "Chapati", "Potato curry"],
      },
      {
        name: "Dinner",
        window: "19:00–21:00",
        items: ["Mixed veg", "Dal fry", "Steamed rice", "Chapati"],
      },
    ],
    confidence: 0.9,
  }),
  messMenuSchema.parse({
    messName: "South Mess Hall — Demo",
    day: "Today",
    meals: [
      {
        name: "Breakfast",
        window: "08:00–10:00",
        items: ["Upma", "Sambar", "Coconut chutney", "Tea"],
      },
      {
        name: "Lunch",
        window: "12:30–14:30",
        items: ["Lemon rice", "Cabbage poriyal", "Rasam", "Curd rice"],
      },
      {
        name: "Dinner",
        window: "19:00–21:00",
        items: ["Idli", "Vada", "Sambar", "Curd rice"],
      },
    ],
    confidence: 0.91,
  }),
  messMenuSchema.parse({
    messName: "Hostel Block C — Demo",
    day: "Today",
    meals: [
      {
        name: "Lunch",
        window: "12:30–14:30",
        items: ["Rajma", "Aloo jeera", "Steamed rice", "Tawa roti"],
      },
      {
        name: "Dinner",
        window: "19:00–21:00",
        items: ["Chana masala", "Dal", "Plain rice", "Roti"],
      },
    ],
    confidence: 0.89,
  }),
  messMenuSchema.parse({
    messName: "Annex Mess — Demo",
    day: "Today",
    meals: [
      {
        name: "Lunch",
        window: "12:30–14:30",
        items: ["Dal tadka", "Potato fry", "Rice", "Tawa roti"],
      },
      {
        name: "Dinner",
        window: "19:00–21:00",
        items: ["Veg hakka noodles", "Cabbage manchurian", "Fried rice"],
      },
    ],
    confidence: 0.9,
  }),
];

/**
 * In mock NIM mode the shared wrapper returns one static fixture. Map distinct
 * image hashes across curated demo menus while keeping index 0 on the shared
 * default so existing tests and repeated scans remain deterministic.
 */
export function selectMockMenuForHash(
  imageHash: string,
  defaultMenu: MessMenu,
): MessMenu {
  const pool = [defaultMenu, ...MOCK_VARIATIONS];
  const prefix = Number.parseInt(imageHash.slice(0, 8), 16);
  if (!Number.isFinite(prefix)) return defaultMenu;
  return pool[prefix % pool.length] ?? defaultMenu;
}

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
