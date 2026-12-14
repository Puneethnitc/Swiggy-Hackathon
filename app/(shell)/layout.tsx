import { getCampusProfile } from "@/shared/auth/profile";
import { AppShell } from "@/shared/ui/app-shell";

export default async function ShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const profile = await getCampusProfile();
  return <AppShell profile={profile}>{children}</AppShell>;
}
