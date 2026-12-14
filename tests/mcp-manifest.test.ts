import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

interface Manifest {
  servers: Record<
    string,
    { endpoint: string; toolCount: number; tools: { name: string }[] }
  >;
}

const manifest = JSON.parse(
  readFileSync(new URL("../shared/mcp/manifest.json", import.meta.url), "utf8"),
) as Manifest;

describe("MCP manifest", () => {
  it("snapshots all four documented servers with 62 tools", () => {
    expect(Object.keys(manifest.servers).sort()).toEqual([
      "dineout",
      "food",
      "instamart",
      "scenes",
    ]);
    const total = Object.values(manifest.servers).reduce(
      (count, server) => count + server.toolCount,
      0,
    );
    expect(total).toBe(62);
    for (const server of Object.values(manifest.servers)) {
      expect(server.tools).toHaveLength(server.toolCount);
    }
  });

  it("contains every tool used by the typed wrappers", () => {
    const required: Record<string, string[]> = {
      food: [
        "search_menu",
        "search_restaurants",
        "get_restaurant_menu",
        "get_addresses",
        "update_food_cart",
        "get_food_cart",
        "place_food_order",
        "get_food_delivery_status",
      ],
      instamart: [
        "search_products",
        "update_cart",
        "get_cart",
        "checkout",
        "track_order",
      ],
      dineout: ["search_restaurants_dineout"],
      scenes: ["discover_events"],
    };

    for (const [server, names] of Object.entries(required)) {
      const available = new Set(
        manifest.servers[server]?.tools.map((tool) => tool.name),
      );
      for (const name of names) {
        expect(available.has(name), `${server}.${name}`).toBe(true);
      }
    }
  });
});
