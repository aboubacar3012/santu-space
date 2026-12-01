import { Suspense, type ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/AppShell";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fr } from "@/i18n/fr";
import { Loader } from "@/components/shared/Loader";

async function ProtectedCommunity({ children }: { children: ReactNode }) {
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableRefresh: true },
  });
  if (!session) redirect("/auth");
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { isActive: true },
  });
  if (!user?.isActive) redirect("/auth");
  return <AppShell>{children}</AppShell>;
}

export default function CommunityLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<Loader className="page-loader" label={fr.state.loading} />}>
      <ProtectedCommunity>{children}</ProtectedCommunity>
    </Suspense>
  );
}
