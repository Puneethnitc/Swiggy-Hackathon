import { runMcpTool } from "@/shared/mcp/tools/call";
import {
  asArray,
  asNumber,
  asOptionalString,
  asRecord,
  asString,
} from "@/shared/mcp/tools/parse";
import type { DineoutRestaurant } from "@/shared/mcp/tools/types";

const DINEOUT = "dineout" as const;

/**
 * Wrapped for completeness. Features 1 and 2 do not use Dineout in the demo.
 */
export async function searchDineoutRestaurants(input: {
  query: string;
  latitude: number;
  longitude: number;
  limit?: number;
}): Promise<DineoutRestaurant[]> {
  return runMcpTool(
    DINEOUT,
    "search_restaurants_dineout",
    {
      query: input.query,
      latitude: input.latitude,
      longitude: input.longitude,
      ...(input.limit !== undefined ? { limit: input.limit } : {}),
    },
    (raw) =>
      asArray(asRecord(raw).restaurants).map((value) => {
        const restaurant = asRecord(value);
        return {
          id: asString(restaurant.id),
          name: asString(restaurant.name, "Restaurant"),
          cuisines: asArray(restaurant.cuisines).map((cuisine) =>
            asString(cuisine),
          ),
          avgRating: asNumber(restaurant.avgRating),
          areaName: asOptionalString(restaurant.areaName),
          distanceKm: asNumber(restaurant.distanceKm),
        };
      }),
    { retry: true },
  );
}
