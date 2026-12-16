"use server";

import { z } from "zod";
import { visionJson } from "@/shared/nim/client";
import { clientEnv } from "@/shared/config/env";
import { searchRestaurants } from "@/shared/mcp/tools/food";
import { scoreMess } from "@/features/feature-1/lib/mess-score";
import type { AnalyzeResult, Deal, MessMenu } from "@/features/feature-1/lib/types";

const MessMenuSchema = z.object({
  messName: z.string().default("Hostel Mess"),
  day: z.string().default("Today"),
  meals: z
    .array(
      z.object({
        name: z.string().default("Meal"),
        window: z.string().default(""),
        items: z.array(z.string()).default([]),
      }),
    )
    .default([]),
  confidence: z.number().min(0).max(1).default(0.8),
});

const DEMO_DEALS: Deal[] = [
  {
    id: "demo-1",
    restaurant: "Butter Bowl",
    name: "Butter Chicken Rice",
    pricePaise: 9900,
    etaMinutes: 18,
    rating: 4.5,
    cuisines: ["North Indian", "Mughlai"],
    imageUrl:
      "https://images.unsplash.com/photo-1603894584373-5acb2b2ae386?w=400&auto=format&fit=crop",
    isVeg: false,
    reason: "Hot butter chicken under ₹100, delivered in ~18 min.",
  },
  {
    id: "demo-2",
    restaurant: "Paneer Press",
    name: "Paneer Tikka Wrap",
    pricePaise: 11900,
    etaMinutes: 20,
    rating: 4.3,
    cuisines: ["North Indian", "Street Food"],
    imageUrl:
      "https://images.unsplash.com/photo-1565557621227-5c47d2ed058f?w=400&auto=format&fit=crop",
    isVeg: true,
    reason: "Crispy paneer wrap, ready in ~20 min.",
  },
  {
    id: "demo-3",
    restaurant: "Biryani Pot",
    name: "Veg Biryani Bowl",
    pricePaise: 10900,
    etaMinutes: 15,
    rating: 4.6,
    cuisines: ["Hyderabadi", "Biryani"],
    imageUrl:
      "https://images.unsplash.com/photo-1563379091-3938db682ca6?w=400&auto=format&fit=crop",
    isVeg: true,
    reason: "Veg biryani under ₹110, ~15 min delivery.",
  },
];

function pickDeals(
  restaurants: Awaited<ReturnType<typeof searchRestaurants>>["restaurants"],
  dishes: Awaited<ReturnType<typeof searchRestaurants>>["dishes"],
  maxPricePaise: number,
  maxEtaMinutes: number,
  count: number,
): Deal[] {
  const candidates = dishes.filter(
    (d) =>
      d.pricePaise > 0 &&
      d.pricePaise <= maxPricePaise &&
      (d.etaMinutes ?? 99) <= maxEtaMinutes &&
      d.id !== "",
  );

  const ranked = candidates
    .sort((a, b) => {
      const pa = a.pricePaise;
      const pb = b.pricePaise;
      if (pa !== pb) return pa - pb;
      const ra = a.restaurantRating ?? 0;
      const rb = b.restaurantRating ?? 0;
      return rb - ra;
    })
    .slice(0, count);

  return ranked.map((d) => ({
    id: d.id,
    restaurant: d.restaurantName || "Restaurant",
    name: d.name,
    pricePaise: d.pricePaise,
    etaMinutes: d.etaMinutes ?? 20,
    rating: d.restaurantRating ?? 4.0,
    cuisines: d.category ? [d.category] : [],
    imageUrl: d.imageUrl,
    isVeg: d.isVeg,
    reason: `₹${(d.pricePaise / 100).toFixed(0)} · ${d.etaMinutes ?? 20} min`,
  }));
}

export async function analyzeMenu(input: {
  imageDataUrl: string;
}): Promise<AnalyzeResult> {
  const { imageDataUrl } = input;

  // 1) Vision: parse the menu photo into a strict MessMenu.
  let parsed: MessMenu;
  let demo = false;
  try {
    const result = await visionJson<MessMenu>({
      imageDataUrl,
      systemPrompt:
        "You are a menu-reading assistant. Parse the uploaded mess-menu photo " +
        "into strict JSON matching the provided schema. Return ONLY JSON, no prose. " +
        "Include messName, day, meals (each with name, window, items[]), and confidence.",
      userPrompt: "Parse this mess menu photo.",
      schema: MessMenuSchema,
    });
    parsed = result.data;
    demo = result.mode === "mock";
  } catch {
    // NIM failure → curated fallback fixture, clearly labelled demo.
    parsed = JSON.parse(
      '{"messName":"Hostel Mess","day":"Today","meals":[{"name":"Lunch","window":"12:30–14:30","items":["Soya chunks curry","Cabbage sabzi","Dal tadka","Steamed rice","Tawa roti"]}],"confidence":0.9}',
    );
    demo = true;
  }

  // 2) Mess score → escape verdict.
  const allItems = parsed.meals.flatMap((m) => m.items);
  const { score, verdict } = scoreMess(allItems);

  // 3) Escape deals only when the mess is worth escaping (score ≤ 60).
  let deals: Deal[] = [];
  if (score <= 60) {
    try {
      const found = await searchRestaurants({
        query: "dinner",
        latitude: 12.9716,
        longitude: 77.5946,
      });
      deals = pickDeals(
        found.restaurants,
        found.dishes,
        clientEnv.escapeMaxPricePaise,
        clientEnv.escapeMaxEtaMinutes,
        3,
      );
    } catch {
      // MCP failure → fallback demo deals.
      deals = DEMO_DEALS;
      demo = true;
    }
    if (deals.length === 0) {
      deals = DEMO_DEALS;
      demo = true;
    }
  }

  return { menu: parsed, deals, demo, verdict };
}
