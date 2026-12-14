"use client";

import { useEffect, useState, type ComponentType } from "react";
import { getFeatureById } from "@/shared/features/registry";
import type { FeatureDefinition } from "@/shared/features/types";
import { ErrorState } from "@/shared/ui/primitives/error-state";
import { Skeleton } from "@/shared/ui/primitives/skeleton";

type FeatureComponent = ComponentType<{ subpath: string[] }>;

export function FeatureMount({
  featureId,
  subpath,
}: {
  featureId: FeatureDefinition["id"];
  subpath: string[];
}) {
  const definition = getFeatureById(featureId);
  const [Component, setComponent] = useState<FeatureComponent | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!definition) return;
    let active = true;
    definition
      .load()
      .then((loaded) => {
        if (active) setComponent(() => loaded.default);
      })
      .catch(() => {
        if (active) setError("This feature failed to load.");
      });
    return () => {
      active = false;
    };
  }, [definition]);

  if (!definition) {
    return (
      <ErrorState
        title="Feature unavailable"
        description="Unknown feature."
      />
    );
  }

  if (error) {
    return <ErrorState title="Feature unavailable" description={error} />;
  }

  if (!Component) {
    return (
      <div className="space-y-4" aria-busy="true">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  return <Component subpath={subpath} />;
}
