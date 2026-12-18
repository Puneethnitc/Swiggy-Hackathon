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
      "/nutrimate",
    ]);
    expect(new Set(FEATURES.map((feature) => feature.path)).size).toBe(3);
  });

  it("resolves by slug and id", () => {
    expect(getFeatureBySlug("messpass")?.id).toBe("feature-1");
    expect(getFeatureBySlug("group-orders")?.id).toBe("feature-2");
    expect(getFeatureBySlug("nutrimate")?.id).toBe("feature-3");
    expect(getFeatureBySlug("nope")).toBeUndefined();
    expect(getFeatureById("feature-3")?.status).toBe("ready");
    expect(getFeatureById("feature-3")?.label).toBe("NutriMate");
  });

  it("loads every feature module with a default component", async () => {
    for (const feature of FEATURES) {
      const loaded = await feature.load();
      expect(typeof loaded.default).toBe("function");
    }
  });

  it("renders the Feature 1 and 2 stubs with their labels", async () => {
    const expected: Record<string, string> = {
      "feature-1": "MessPass",
      "feature-2": "Campus Group Orders",
    };
    for (const feature of FEATURES.filter((item) => item.id !== "feature-3")) {
      const loaded = await feature.load();
      const html = renderToStaticMarkup(
        createElement(loaded.default, { subpath: [] }),
      );
      expect(html).toContain(expected[feature.id]);
    }
  });

  it("loads NutriMate as a client entry without expecting SSR content", async () => {
    // Feature 3 is a client component that loads live state in useEffect and
    // initially renders a loading skeleton, unlike the static Feature 1/2 stubs.
    const feature = getFeatureById("feature-3");
    expect(feature).toBeDefined();
    const loaded = await feature!.load();
    expect(typeof loaded.default).toBe("function");
  });
});
