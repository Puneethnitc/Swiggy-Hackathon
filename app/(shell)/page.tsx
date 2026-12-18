import Link from "next/link";
import { CAMPUS_PASS_LABEL, DEMO_CAMPUS } from "@/shared/config/demo";
import { clientEnv, getDemoModes } from "@/shared/config/env";
import { getCampusProfile } from "@/shared/auth/profile";
import { getAddresses } from "@/shared/mcp/tools/food";
import { FEATURES } from "@/shared/features/registry";
import { CampusPassCard } from "@/shared/ui/campus-pass";
import { Avatar } from "@/shared/ui/primitives/avatar";
import { Card } from "@/shared/ui/primitives/card";
import { LocationHeader } from "@/app/(shell)/components/location-header";
import { OnboardingSteps } from "@/app/(shell)/components/onboarding-steps";
import { SwiggyRestaurantCard } from "@/app/(shell)/components/swiggy-restaurant-card";

/**
 * The delivery address shown in the header comes from the Swiggy MCP
 * (`get_addresses`) — the user's real saved address, never a hardcoded one.
 * Until Swiggy is connected we stay neutral: connecting is asked for later,
 * at the moment it is genuinely needed (starting an order).
 */
async function swiggyDeliveryAddress(): Promise<string> {
  try {
    const addresses = await getAddresses();
    const primary = addresses.find((address) => address.id !== "");
    if (primary) return `${primary.label}, ${primary.addressLine}`;
    return "Add a delivery address when you start an order";
  } catch {
    return "Add a delivery address when you start an order";
  }
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string }>;
}) {
  const { campus } = await searchParams;
  const profile = await getCampusProfile();
  const modes = getDemoModes();

  // Step 1 of onboarding: not signed in yet. Ask for login/signup first.
  if (!profile) {
    return (
      <div className="space-y-6">
        <section className="space-y-3">
          <span className="inline-flex rounded-pill border border-border bg-surface-raised px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
            {CAMPUS_PASS_LABEL} · {DEMO_CAMPUS.name}
          </span>
          <h1 className="text-2xl font-bold leading-tight">
            One campus cart. Log in to join it.
          </h1>
          <p className="text-sm text-muted">
            Campus group orders split one Swiggy cart across students. Create
            your account or log in to connect your campus, then link Swiggy
            once for live restaurants and menus.
          </p>
        </section>

        <OnboardingSteps active={1} />

        <CampusPassCard
          domains={clientEnv.campusEmailDomains}
          highlight={campus === "required"}
        />

        <div className="flex flex-wrap gap-2">
          <span className="rounded-pill border border-border bg-surface-raised px-3 py-1.5 text-xs font-medium">
            Swiggy MCP:{" "}
            <strong
              className={
                modes.swiggy === "mock" ? "text-mint" : "text-primary-strong"
              }
            >
              {modes.swiggy === "live" ? "live" : "enabled"}
            </strong>
          </span>
          <span className="rounded-pill border border-border bg-surface-raised px-3 py-1.5 text-xs font-medium">
            NVIDIA NIM:{" "}
            <strong
              className={
                modes.nim === "mock" ? "text-mint" : "text-primary-strong"
              }
            >
              {modes.nim === "live" ? "live" : "enabled"}
            </strong>
          </span>
        </div>
      </div>
    );
  }

  const deliveryAddress = await swiggyDeliveryAddress();

  return (
    <div className="space-y-0">
      <LocationHeader location={deliveryAddress} />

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
      </section>

      <div className="px-4 py-4">
        <OnboardingSteps active={2} />
      </div>

      <Card className="mx-4 px-4 py-4">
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
      </Card>

      <Card className="mx-4 mt-3 px-4 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold">Connect Swiggy</p>
            <p className="mt-1 text-sm text-muted">
              Link your Swiggy account to browse nearby restaurants, dishes, and
              start group orders.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/auth/swiggy/connect?next=/group-orders/new"
              className="inline-flex min-h-10 items-center rounded-pill bg-primary px-4 text-sm font-semibold text-white"
            >
              Connect Swiggy
            </a>
            <Link
              href="/group-orders/new"
              className="inline-flex min-h-10 items-center rounded-pill border border-border bg-surface-raised px-4 text-sm font-semibold text-ink"
            >
              Start group order
            </Link>
          </div>
        </div>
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