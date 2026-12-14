import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  FEATURES,
  getFeatureById,
  getFeatureBySlug,
} from "@/shared/features/registry";

describe("feature registry", () => {
  it("has exactly the three frozen entries", () => {
    expect(FEATURES.map((feature) => feature.id)).toEqual([
      "feature-1",
      "feature-2",
      "feature-3",
    ]);
    expect(FEATURES.map((feature) => feature.path)).toEqual([
      "/messpass",
      "/group-orders",
      "/coming-soon",
    ]);
    expect(new Set(FEATURES.map((feature) => feature.path)).size).toBe(3);
  });

  it("resolves by slug and id", () => {
    expect(getFeatureBySlug("messpass")?.id).toBe("feature-1");
    expect(getFeatureBySlug("group-orders")?.id).toBe("feature-2");
    expect(getFeatureBySlug("nope")).toBeUndefined();
    expect(getFeatureById("feature-3")?.status).toBe("coming-soon");
  });

  it("loads every feature module with a default component", async () => {
    for (const feature of FEATURES) {
      const loaded = await feature.load();
      expect(typeof loaded.default).toBe("function");
    }
  });

  it("renders each stub with its feature label", async () => {
    const expected: Record<string, string> = {
      "feature-1": "MessPass",
      "feature-2": "Campus Group Orders",
      "feature-3": "Coming Soon",
    };
    for (const feature of FEATURES) {
      const loaded = await feature.load();
      const html = renderToStaticMarkup(
        createElement(loaded.default, { subpath: [] }),
      );
      expect(html).toContain(expected[feature.id]);
    }
  });
});
