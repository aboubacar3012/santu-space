import { MembershipRole, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError } from "@/lib/server/api-response";
import { ApiError, getSessionUserId } from "@/lib/server/auth";
import { hashInvitationToken, INVITATION_LINK_PATTERN } from "@/lib/server/invitation-link";

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  try {
    const userId = await getSessionUserId(request);
    const { token } = await params;
    if (!INVITATION_LINK_PATTERN.test(token)) throw new ApiError(404, "Invitation invalide ou expirée.");
    const defaultId = process.env.SANTU_COMMUNITY_ID;
    if (!defaultId) throw new ApiError(503, "Communauté par défaut non configurée.");
    const status = await prisma.$transaction(async (tx) => {
      const link = await tx.communityInvitationLink.findUnique({
        where: { tokenHash: hashInvitationToken(token) },
      });
      if (!link || link.expiresAt <= new Date()) throw new ApiError(404, "Invitation invalide ou expirée.");
      const eligible = await tx.membership.findUnique({
        where: { userId_communityId: { userId, communityId: defaultId } },
      });
      if (!eligible?.approved) throw new ApiError(403, "Vous devez être membre de Santu Space.");
      const existing = await tx.membership.findUnique({
        where: { userId_communityId: { userId, communityId: link.communityId } },
      });
      if (existing) return existing.approved ? "member" : "pending";
      await tx.membership.create({
        data: { userId, communityId: link.communityId, role: MembershipRole.MEMBER, approved: false },
      });
      return "pending";
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ status }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
