import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { apiError, parseJson } from "@/lib/server/api-response";
import { ApiError, getSessionUserId } from "@/lib/server/auth";

const schema = z.object({ action: z.enum(["accept", "decline"]) }).strict();

export async function PATCH(request: Request, { params }: { params: Promise<{ invitationId: string }> }) {
  try {
    const { invitationId } = await params;
    const inviteeId = await getSessionUserId(request);
    const { action } = await parseJson(request, schema);
    await prisma.$transaction(async (tx) => {
      const invitation = await tx.communityInvitation.findFirst({
        where: { id: invitationId, inviteeId },
      });
      if (!invitation) throw new ApiError(404, "Invitation introuvable.");
      if (invitation.status !== "PENDING") throw new ApiError(409, "Cette invitation a déjà été traitée.");
      if (action === "accept") {
        const membership = await tx.membership.findUnique({
          where: { userId_communityId: { userId: inviteeId, communityId: invitation.communityId } },
        });
        if (membership) throw new ApiError(409, "Vous appartenez déjà à cette communauté ou attendez une validation.");
      }
      const updated = await tx.communityInvitation.updateMany({
        where: { id: invitationId, inviteeId, status: "PENDING" },
        data: { status: action === "accept" ? "ACCEPTED" : "DECLINED", respondedAt: new Date() },
      });
      if (!updated.count) throw new ApiError(409, "Cette invitation a déjà été traitée.");
      if (action === "accept") {
        await tx.membership.create({
          data: { userId: inviteeId, communityId: invitation.communityId, role: invitation.role, approved: true },
        });
      }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return apiError(error);
  }
}
