"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: "🏠" },
  { href: "/group-orders", label: "Orders", icon: "📦" },
  { href: "/messpass", label: "MessPass", icon: "🍱" },
] as const;

export function MobileBottomNav() {
  const pathname = usePathname();

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(href + "/");

  return (
    <>
      {/* Floating action button — start a group order */}
      <Link
        href="/group-orders/new"
        className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-14 h-14 rounded-full bg-primary text-white flex items-center justify-center shadow-lg text-xl"
      >
        +
      </Link>

      {/* Bottom navigation */}
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 bg-surface-raised border-t border-border px-4 py-3 safe-bottom"
      >
        <div className="flex items-center justify-around gap-1">
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 p-2 rounded-xl min-w-[60px] ${
                  active
                    ? "bg-primary-soft text-primary"
                    : "text-muted"
                }`}
              >
                <span className="text-xl">{item.icon}</span>
                <span
                  className={`text-[10px] font-semibold leading-tight ${
                    active ? "font-bold" : "font-normal"
                  }`}
                >
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
