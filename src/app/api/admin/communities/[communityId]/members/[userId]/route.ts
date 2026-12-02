import { MembershipRole, Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { ApiError, getSessionUserId } from "@/lib/server/auth";
import { apiError, parseJson } from "@/lib/server/api-response";

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("approve") }).strict(),
  z.object({ action: z.literal("role"), role: z.enum(["ADMIN", "MODERATOR", "MEMBER"]) }).strict(),
]);

async function changeMembership(request: Request, communityId: string, targetId: string, action: z.infer<typeof actionSchema> | null) {
  const actorId = await getSessionUserId(request);
  await prisma.$transaction(async (tx) => {
    const actor = await tx.membership.findUnique({ where: { userId_communityId: { userId: actorId, communityId } } });
    if (!actor?.approved || actor.role !== MembershipRole.ADMIN) throw new ApiError(403, "Accès réservé aux administrateurs.");
    const target = await tx.membership.findUnique({
      where: { userId_communityId: { userId: targetId, communityId } },
      include: { user: { select: { isActive: true } } },
    });
    if (!target) throw new ApiError(404, "Membre introuvable.");
    if (actorId === targetId) throw new ApiError(403, "Vous ne pouvez pas modifier votre propre accès.");
    if (action?.action === "approve" && !target.user.isActive) throw new ApiError(409, "Ce compte est désactivé.");
    if (action?.action === "role" && !target.approved) throw new ApiError(409, "Validez ce membre avant de modifier son rôle.");
    if (target.approved && target.role === MembershipRole.ADMIN && (!action || (action.action === "role" && action.role !== MembershipRole.ADMIN))) {
      const admins = await tx.membership.count({ where: { communityId, approved: true, role: MembershipRole.ADMIN } });
      if (admins <= 1) throw new ApiError(409, "La communauté doit conserver un administrateur.");
    }
    if (!action) {
      await tx.membership.delete({ where: { id: target.id } });
    } else {
      await tx.membership.update({
        where: { id: target.id },
        data: action.action === "approve" ? { approved: true } : { role: action.role },
      });
    }
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ communityId: string; userId: string }> }) {
  try {
    const { communityId, userId } = await params;
    const action = await parseJson(request, actionSchema);
    await changeMembership(request, communityId, userId, action);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ communityId: string; userId: string }> }) {
  try {
    const { communityId, userId } = await params;
    await changeMembership(request, communityId, userId, null);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return apiError(error);
  }
}
