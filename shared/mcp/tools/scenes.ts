import { runMcpTool } from "@/shared/mcp/tools/call";
import {
  asArray,
  asOptionalString,
  asRecord,
  asString,
  priceToPaise,
} from "@/shared/mcp/tools/parse";
import type { CampusEvent } from "@/shared/mcp/tools/types";

const SCENES = "scenes" as const;

/**
 * Wrapped for completeness. Features 1 and 2 do not use Scenes in the demo.
 */
export async function discoverEvents(input: {
  latitude?: number;
  longitude?: number;
  addressId?: string;
}): Promise<CampusEvent[]> {
  return runMcpTool(
    SCENES,
    "discover_events",
    input.addressId
      ? { addressId: input.addressId }
      : {
          latitude: input.latitude,
          longitude: input.longitude,
        },
    (raw) =>
      asArray(asRecord(raw).events).map((value) => {
        const event = asRecord(value);
        return {
          id: asString(event.id),
          title: asString(event.title, "Event"),
          genre: asOptionalString(event.genre),
          venueName: asOptionalString(event.venueName),
          date: asOptionalString(event.date),
          startingPricePaise: priceToPaise(event.startingPrice) || undefined,
        };
      }),
    { retry: true },
  );
}
