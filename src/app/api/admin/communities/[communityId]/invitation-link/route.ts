import { MembershipRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError } from "@/lib/server/api-response";
import { requireMembership } from "@/lib/server/auth";
import { createInvitationToken, hashInvitationToken, INVITATION_LINK_DURATION } from "@/lib/server/invitation-link";

export async function POST(request: Request, { params }: { params: Promise<{ communityId: string }> }) {
  try {
    const { communityId } = await params;
    await requireMembership(communityId, request, [MembershipRole.ADMIN]);
    const token = createInvitationToken();
    const expiresAt = new Date(Date.now() + INVITATION_LINK_DURATION);
    const tokenHash = hashInvitationToken(token);
    await prisma.communityInvitationLink.upsert({
      where: { communityId },
      create: { communityId, tokenHash, expiresAt },
      update: { tokenHash, expiresAt },
    });
    return NextResponse.json({ token, expiresAt }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
