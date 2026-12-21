import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  FEATURES,
  getFeatureById,
  getFeatureBySlug,
} from "@/shared/features/registry";

describe("feature registry", () => {
  it("has the active feature entries", () => {
    expect(FEATURES.map((feature) => feature.id)).toEqual([
      "feature-2",
      "feature-3",
    ]);
    expect(FEATURES.map((feature) => feature.path)).toEqual([
      "/group-orders",
      "/nutri",
    ]);
    expect(new Set(FEATURES.map((feature) => feature.path)).size).toBe(2);
  });

  it("resolves by slug and id", () => {
    expect(getFeatureBySlug("group-orders")?.id).toBe("feature-2");
    expect(getFeatureBySlug("nutri")?.id).toBe("feature-3");
    expect(getFeatureBySlug("nope")).toBeUndefined();
    expect(getFeatureById("feature-3")?.status).toBe("ready");
    expect(getFeatureById("feature-3")?.label).toBe("Nutri");
  });

  it("loads every feature module with a default component", async () => {
    for (const feature of FEATURES) {
      const loaded = await feature.load();
      expect(typeof loaded.default).toBe("function");
    }
  });

  it("renders the Feature 2 stub with its label", async () => {
    const feature = getFeatureById("feature-2");
    expect(feature).toBeDefined();
    const loaded = await feature!.load();
    const html = renderToStaticMarkup(
      createElement(loaded.default, { subpath: [] }),
    );
    expect(html).toContain("Campus Group Orders");
  });

  it("loads Nutri as a client entry without expecting SSR content", async () => {
    // Feature 3 is a client component that loads live state in useEffect and
    // initially renders a loading skeleton, unlike the static Feature 2 stub.
    const feature = getFeatureById("feature-3");
    expect(feature).toBeDefined();
    const loaded = await feature!.load();
    expect(typeof loaded.default).toBe("function");
  });
});
