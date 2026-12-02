import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hashInvitationToken, INVITATION_LINK_PATTERN } from "@/lib/server/invitation-link";
import { fr } from "@/i18n/fr";
import { InvitationLanding } from "@/components/community/InvitationLanding";

export const instant = false;

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const session = await auth.api.getSession({ headers: await headers(), query: { disableRefresh: true } });
  const active = session && await prisma.user.findUnique({ where: { id: session.user.id }, select: { isActive: true } });
  if (!active?.isActive) {
    const returnTo = INVITATION_LINK_PATTERN.test(token) ? `/invite/${token}` : "/";
    redirect(`/auth?${new URLSearchParams({ returnTo })}`);
  }
  const invitation = INVITATION_LINK_PATTERN.test(token)
    ? await prisma.communityInvitationLink.findUnique({
        where: { tokenHash: hashInvitationToken(token) },
        select: { expiresAt: true, community: { select: { name: true } } },
      })
    : null;
  if (!invitation || invitation.expiresAt <= new Date()) {
    return <main className="auth-page"><section className="auth-card">
      <p role="alert">{fr.invitations.invalidLink}</p>
      <Link href="/">{fr.invitations.home}</Link>
    </section></main>;
  }
  return <InvitationLanding token={token} communityName={invitation.community.name} />;
}
