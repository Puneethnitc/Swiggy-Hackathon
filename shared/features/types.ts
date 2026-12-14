import type { ComponentType } from "react";

export type FeatureStatus = "ready" | "coming-soon";

export interface FeatureModule {
  default: ComponentType<{ subpath: string[] }>;
}

export interface FeatureDefinition {
  id: "feature-1" | "feature-2" | "feature-3";
  path: string;
  label: string;
  blurb: string;
  accent: "primary" | "mint" | "neutral";
  status: FeatureStatus;
  load: () => Promise<FeatureModule>;
}
