import Link from "next/link";
import { CAMPUS_PASS_LABEL, DEMO_CAMPUS } from "@/shared/config/demo";
import { clientEnv, getDemoModes } from "@/shared/config/env";
import { getCampusProfile } from "@/shared/auth/profile";
import { FEATURES } from "@/shared/features/registry";
import { CampusPassCard } from "@/shared/ui/campus-pass";
import { Avatar } from "@/shared/ui/primitives/avatar";
import { Card } from "@/shared/ui/primitives/card";
import { LocationHeader } from "@/app/(shell)/components/location-header";
import { SwiggyRestaurantCard } from "@/app/(shell)/components/swiggy-restaurant-card";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string }>;
}) {
  const { campus } = await searchParams;
  const profile = await getCampusProfile();
  const modes = getDemoModes();

  return (
    <div className="space-y-0">
      <LocationHeader
        location={DEMO_CAMPUS.address}
        onChangeHref="/addresses"
      />

      <section className="px-4 py-4 space-y-4">
        <span className="inline-flex rounded-pill border border-border bg-surface-raised px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
          {CAMPUS_PASS_LABEL} · {DEMO_CAMPUS.name}
        </span>
        <h1 className="mt-2 text-xl font-bold leading-tight">
          One campus. Two ways out of the mess.
        </h1>
        <p className="mt-1 text-sm text-muted">
          Scan today&apos;s mess menu for three sub-₹120 escape deals, or join a
          live campus order and split delivery with students already ordering.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className="rounded-pill border border-border bg-surface-raised px-3 py-1.5 text-xs font-medium">
            Swiggy MCP:{" "}
            <strong className={modes.swiggy === "mock" ? "text-mint" : "text-primary-strong"}>
              {modes.swiggy === "live" ? "live" : "enabled"}
            </strong>
          </span>
          <span className="rounded-pill border border-border bg-surface-raised px-3 py-1.5 text-xs font-medium">
            NVIDIA NIM:{" "}
            <strong className={modes.nim === "mock" ? "text-mint" : "text-primary-strong"}>
              {modes.nim === "live" ? "live" : "enabled"}
            </strong>
          </span>
        </div>
      </section>

      <Card className="px-4 py-4">
        {profile ? (
          <div className="flex items-start gap-3">
            <Avatar name={profile.displayName} size="lg" />
            <div className="min-w-0">
              <p className="text-sm font-semibold">{profile.displayName}</p>
              <p className="truncate text-xs text-muted">{profile.email}</p>
              <p className="mt-2 text-xs text-muted">
                {DEMO_CAMPUS.name} · campus session active
              </p>
              <p className="mt-3 rounded-xl bg-mint-soft px-3 py-2 text-xs text-mint">
                Your campus profile is ready for group ordering.
              </p>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-sm font-semibold">Campus pass required</p>
            <p className="mt-2 text-sm text-muted">
              Sign in below with a campus email and access code to attach a
              student profile to this campus session.
            </p>
            <Link
              href="#campus-pass"
              className="mt-4 inline-flex min-h-10 items-center rounded-pill bg-primary px-4 text-sm font-semibold text-white"
            >
              Get campus pass
            </Link>
          </div>
        )}
      </Card>

      <section className="px-4 py-4 space-y-4" aria-labelledby="features-heading">
        <h2 id="features-heading" className="text-lg font-semibold">
          Feature modules
        </h2>
        <p className="text-sm text-muted">
          Mounted from the shared registry. Each tab owns its own folder.
        </p>
        <div className="grid gap-3">
          {FEATURES.map((feature) => (
            <SwiggyRestaurantCard
              key={feature.id}
              id={feature.id}
              name={feature.label}
              imageUrl={null}
              cuisines={[feature.status === "coming-soon" ? "Coming soon" : "Shell ready"]}
              avgRating={undefined}
              costForTwoPaise={undefined}
              offer={
                feature.status === "coming-soon"
                  ? "Coming soon"
                  : "Shell ready"
              }
              areaName={feature.path}
              distanceKm={undefined}
              etaMinutes={undefined}
              href={feature.path}
            />
          ))}
        </div>
      </section>

      {profile ? null : (
        <section id="campus-pass" className="px-4 py-4" aria-label="Campus pass sign in">
          <CampusPassCard
            domains={clientEnv.campusEmailDomains}
            highlight={campus === "required"}
          />
        </section>
      )}

      <section className="px-4 py-4 space-y-4" aria-label="Platform status">
        <div className="grid gap-3">
          <Card className="px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Adapters
            </p>
            <p className="mt-2 text-sm">
              Swiggy MCP and NVIDIA NIM are integrated through environment-controlled
              adapters, with live connections available when configured.
            </p>
          </Card>
          <Card className="px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Realtime
            </p>
            <p className="mt-2 text-sm">
              Group order tables are in the realtime publication with campus-scoped
              RLS.
            </p>
          </Card>
          <Card className="px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Handoff
            </p>
            <p className="mt-2 text-sm">
              MessPass → Group Orders uses a URL contract only. No cross-feature
              imports.
            </p>
          </Card>
        </div>
      </section>
    </div>
  );
}
