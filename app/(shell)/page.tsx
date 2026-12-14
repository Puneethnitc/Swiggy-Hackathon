import Link from "next/link";
import { CAMPUS_PASS_LABEL, DEMO_CAMPUS } from "@/shared/config/demo";
import {
  clientEnv,
  getDemoModes,
  getNimConfig,
  getSupabaseConfig,
} from "@/shared/config/env";
import { getCampusProfile } from "@/shared/auth/profile";
import { FEATURES } from "@/shared/features/registry";
import { cn } from "@/shared/lib/cn";
import { CampusPassCard } from "@/shared/ui/campus-pass";
import { Avatar } from "@/shared/ui/primitives/avatar";
import { Card } from "@/shared/ui/primitives/card";

const accentClasses = {
  primary: "border-primary/25 bg-primary-soft",
  mint: "border-mint/25 bg-mint-soft",
  neutral: "border-border bg-surface-raised",
} as const;

const accentBadge = {
  primary: "bg-primary/15 text-primary-strong",
  mint: "bg-mint/15 text-mint",
  neutral: "bg-surface text-muted",
} as const;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string }>;
}) {
  const { campus } = await searchParams;
  const profile = await getCampusProfile();
  const modes = getDemoModes();
  const supabase = getSupabaseConfig();
  const nim = getNimConfig();

  return (
    <div className="space-y-8">
      <section className="grid gap-6 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <div>
          <span className="inline-flex rounded-pill border border-border bg-surface-raised px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted">
            {CAMPUS_PASS_LABEL} · {DEMO_CAMPUS.name}
          </span>
          <h1 className="mt-4 max-w-2xl text-3xl font-bold leading-tight sm:text-4xl">
            One campus. Two ways out of the mess.
          </h1>
          <p className="mt-3 max-w-2xl text-base text-muted">
            Scan today&apos;s mess menu for three sub-₹120 escape deals, or join
            a live campus order and split delivery with students already
            ordering.
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs font-medium">
            <span className="rounded-pill border border-border bg-surface-raised px-3 py-1.5">
              Swiggy MCP:{" "}
              <strong className={modes.swiggy === "mock" ? "text-mint" : "text-primary-strong"}>
                {modes.swiggy === "live" ? "live" : "enabled"}
              </strong>
            </span>
            <span className="rounded-pill border border-border bg-surface-raised px-3 py-1.5">
              NVIDIA NIM:{" "}
              <strong className={modes.nim === "mock" ? "text-mint" : "text-primary-strong"}>
                {modes.nim === "live" ? "live" : "enabled"}
              </strong>
            </span>
            <span className="rounded-pill border border-border bg-surface-raised px-3 py-1.5">
              Supabase:{" "}
              <strong
                className={
                  supabase.url && supabase.anonKey ? "text-mint" : "text-warning"
                }
              >
                {supabase.url && supabase.anonKey ? "configured" : "env missing"}
              </strong>
            </span>
            <span className="rounded-pill border border-border bg-surface-raised px-3 py-1.5">
              NIM key:{" "}
              <strong className={nim.apiKey ? "text-mint" : "text-warning"}>
                {nim.apiKey ? "present (server)" : "not set"}
              </strong>
            </span>
          </div>
        </div>

        <Card className="bg-surface-raised">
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
      </section>

      <section aria-labelledby="features-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="features-heading" className="text-xl font-semibold">
              Feature modules
            </h2>
            <p className="mt-1 text-sm text-muted">
              Mounted from the shared registry. Each tab owns its own folder.
            </p>
          </div>
          <p className="text-xs text-muted">
            {FEATURES.length} registry entries · shell v0.1
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {FEATURES.map((feature) => (
            <Link
              key={feature.id}
              href={feature.path}
              className={cn(
                "group flex min-h-44 flex-col rounded-card border p-5 shadow-card transition-transform hover:-translate-y-0.5",
                accentClasses[feature.accent],
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={cn(
                    "rounded-pill px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide",
                    accentBadge[feature.accent],
                  )}
                >
                  {feature.status === "coming-soon" ? "Coming soon" : "Shell ready"}
                </span>
                <span
                  aria-hidden="true"
                  className="text-lg transition-transform group-hover:translate-x-0.5"
                >
                  →
                </span>
              </div>
              <h3 className="mt-4 text-lg font-semibold">{feature.label}</h3>
              <p className="mt-2 text-sm text-muted">{feature.blurb}</p>
              <p className="mt-auto pt-4 text-xs font-medium text-muted">
                {feature.path}
              </p>
            </Link>
          ))}
        </div>
      </section>

      {profile ? null : (
        <section id="campus-pass" aria-label="Campus pass sign in">
          <CampusPassCard
            domains={clientEnv.campusEmailDomains}
            highlight={campus === "required"}
          />
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-3" aria-label="Platform status">
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Adapters
          </p>
          <p className="mt-2 text-sm">
            Swiggy MCP and NVIDIA NIM are integrated through environment-controlled
            adapters, with live connections available when configured.
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Realtime
          </p>
          <p className="mt-2 text-sm">
            Group order tables are in the realtime publication with campus-scoped
            RLS.
          </p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Handoff
          </p>
          <p className="mt-2 text-sm">
            MessPass → Group Orders uses a URL contract only. No cross-feature
            imports.
          </p>
        </Card>
      </section>
    </div>
  );
}
