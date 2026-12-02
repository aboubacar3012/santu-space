import { MembershipRole, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { apiError, parseJson } from "@/lib/server/api-response";
import { ApiError, getSessionUserId } from "@/lib/server/auth";

const schema = z.object({
  userId: z.string().min(1),
  role: z.enum(["ADMIN", "MODERATOR", "MEMBER"]),
}).strict();

export async function POST(request: Request, { params }: { params: Promise<{ communityId: string }> }) {
  try {
    const { communityId } = await params;
    const inviterId = await getSessionUserId(request);
    const input = await parseJson(request, schema);
    const defaultId = process.env.SANTU_COMMUNITY_ID;
    if (!defaultId) throw new ApiError(503, "Communauté par défaut non configurée.");
    const invitation = await prisma.$transaction(async (tx) => {
      const inviter = await tx.membership.findUnique({ where: { userId_communityId: { userId: inviterId, communityId } } });
      if (!inviter?.approved || inviter.role !== MembershipRole.ADMIN) throw new ApiError(403, "Accès réservé aux administrateurs.");
      const eligible = await tx.membership.findFirst({
        where: { userId: input.userId, communityId: defaultId, approved: true, user: { isActive: true } },
        select: { id: true },
      });
      if (!eligible) throw new ApiError(422, "Cette personne n'est pas membre actif de la communauté par défaut.");
      const existing = await tx.membership.findUnique({ where: { userId_communityId: { userId: input.userId, communityId } } });
      if (existing) throw new ApiError(409, "Cette personne appartient déjà à la communauté ou attend une validation.");
      return tx.communityInvitation.create({ data: { communityId, inviterId, inviteeId: input.userId, role: input.role } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json(invitation, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
