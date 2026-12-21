import type { FeatureDefinition } from "@/shared/features/types";

/**
 * The single source of truth for mounted features. Created once in Phase 1;
 * feature branches never edit this file.
 */
export const FEATURES: FeatureDefinition[] = [
  {
    id: "feature-2",
    path: "/group-orders",
    label: "Group Orders",
    blurb: "Join a campus order, split delivery, and check out together.",
    accent: "mint",
    status: "ready",
    load: () => import("@/features/feature-2/entry"),
  },
  {
    id: "feature-3",
    path: "/nutri",
    label: "Nutri",
    blurb: "Track your meals and get food ideas that fit your goals.",
    accent: "neutral",
    status: "ready",
    load: () => import("@/features/feature-3/entry"),
  },
];

export function getFeatureBySlug(slug: string): FeatureDefinition | undefined {
  return FEATURES.find((feature) => feature.path === `/${slug}`);
}

export function getFeatureById(
  id: FeatureDefinition["id"],
): FeatureDefinition | undefined {
  return FEATURES.find((feature) => feature.id === id);
}
