import { notFound } from "next/navigation";
import { getFeatureBySlug } from "@/shared/features/registry";
import { FeatureMount } from "@/shared/ui/feature-mount";

export default async function FeaturePage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const feature = getFeatureBySlug(slug[0] ?? "");

  if (!feature) notFound();

  return (
    <FeatureMount featureId={feature.id} subpath={slug.slice(1)} />
  );
}
