import { getCampusProfile } from "@/shared/auth/profile";
import { AppShell } from "@/shared/ui/app-shell";
import { MobileBottomNav } from "@/app/(shell)/components/mobile-bottom-nav";

export default async function ShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getCampusProfile();
  return (
    <div className="flex min-h-dvh flex-col pb-20 safe-bottom">
      <AppShell profile={profile}>{children}</AppShell>
      <MobileBottomNav />
    </div>
  );
}
