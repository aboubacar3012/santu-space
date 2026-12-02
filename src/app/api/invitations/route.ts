import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError } from "@/lib/server/api-response";
import { getSessionUserId } from "@/lib/server/auth";

export async function GET(request: Request) {
  try {
    const inviteeId = await getSessionUserId(request);
    const invitations = await prisma.communityInvitation.findMany({
      where: { inviteeId, status: "PENDING" },
      select: {
        id: true, role: true, createdAt: true,
        community: { select: { id: true, name: true } },
        inviter: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(invitations);
  } catch (error) {
    return apiError(error);
  }
}
