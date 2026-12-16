import Link from "next/link";
import type { ReactNode } from "react";
import { signOutCampusPass } from "@/shared/auth/actions";
import type { CampusProfile } from "@/shared/auth/profile";
import { CAMPUS_PASS_LABEL, DEMO_CAMPUS } from "@/shared/config/demo";
import { FEATURES } from "@/shared/features/registry";
import { cn } from "@/shared/lib/cn";
import { Avatar } from "@/shared/ui/primitives/avatar";
import { Nav, type NavItem } from "@/shared/ui/nav";

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", icon: "home" },
  ...FEATURES.map((feature) => ({
    href: feature.path,
    label: feature.label,
    icon:
      feature.id === "feature-1"
        ? ("scan" as const)
        : feature.id === "feature-2"
          ? ("users" as const)
          : ("spark" as const),
  })),
];

export function AppShell({
  profile,
  children,
}: {
  profile: CampusProfile | null;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2"
            aria-label="Swiggy Campus home"
          >
            <span className="grid size-9 place-items-center rounded-2xl bg-primary text-sm font-black text-white">
              S
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold leading-tight">
                Swiggy Campus
              </span>
              <span className="block truncate text-[11px] text-muted">
                {DEMO_CAMPUS.name}
              </span>
            </span>
          </Link>

          <div className="hidden flex-1 justify-center md:flex">
            <Nav items={NAV_ITEMS} variant="desktop" />
          </div>

          <div className="hidden md:flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-full border border-border bg-white px-2 py-1.5 shadow-sm">
              <span className="text-[10px] text-muted">
                {DEMO_CAMPUS.name.split(" ")[0]}
              </span>
              <svg
                aria-hidden="true"
                className="w-3 h-3 text-primary-strong"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M12 2c5.523 0 10 4.477 10 10s-4.477 10-10 10S2 16.477 2 11c0-1.931.53-3.723 1.414-5.243L8.757 4.757A9.94 9.94 0 0 1 12 2Z" />
              </svg>
            </div>
            <div className="relative w-full max-w-md">
              <svg
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="search"
                placeholder="Search food & groceries"
                className="w-full pl-9 pr-3 py-1.5 text-sm text-ink bg-transparent placeholder:text-muted focus:outline-none"
              />
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <span
              className={cn(
                "hidden rounded-pill border px-3 py-1 text-[11px] font-semibold sm:inline-flex",
                profile
                  ? "border-mint/30 bg-mint-soft text-mint"
                  : "border-border bg-surface-raised text-muted",
              )}
            >
              {CAMPUS_PASS_LABEL}
            </span>
            {profile ? (
              <form action={signOutCampusPass} className="flex items-center gap-2">
                <Avatar name={profile.displayName} size="sm" />
                <span className="hidden max-w-24 truncate text-xs font-medium sm:block">
                  {profile.displayName}
                </span>
                <button
                  type="submit"
                  className="rounded-pill px-2 py-1 text-xs font-medium text-muted hover:text-danger"
                >
                  Sign out
                </button>
              </form>
            ) : (
              <Link
                href="/?campus=required"
                className="rounded-pill border border-border bg-surface-raised px-3 py-1.5 text-xs font-semibold text-ink hover:border-primary/40"
              >
                Campus pass
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 md:pb-12">
        {children}
      </main>

      <footer className="mx-auto w-full max-w-6xl px-4 pb-24 pt-2 text-[11px] leading-relaxed text-muted md:pb-6">
        <p>
          Hackathon demo · Campus pass is a local demo gate, not Swiggy Student
          Rewards verification. Payments are simulated. Mock mode needs no API
          keys.
        </p>
      </footer>

      <Nav items={NAV_ITEMS} variant="mobile" />
    </div>
  );
}
