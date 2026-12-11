import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await getCurrentActor();
  if (!actor) {
    redirect("/login");
  }

  return (
    <AppShell
      user={{
        userId: actor.userId,
        loginId: actor.loginId,
        fullName: actor.fullName,
        jobTitle: actor.jobTitle,
        roles: actor.roles,
        permissions: Array.from(actor.permissions),
        mustChangePassword: actor.mustChangePassword,
      }}
    >
      {children}
    </AppShell>
  );
}
