import { MembershipRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { apiError } from "@/lib/server/api-response";
import { ApiError, requireMembership } from "@/lib/server/auth";

export async function GET(request: Request, { params }: { params: Promise<{ communityId: string }> }) {
  try {
    const { communityId } = await params;
    await requireMembership(communityId, request, [MembershipRole.ADMIN]);
    const defaultId = process.env.SANTU_COMMUNITY_ID;
    if (!defaultId) throw new ApiError(503, "Communauté par défaut non configurée.");
    const query = z.string().trim().min(2).max(100).parse(new URL(request.url).searchParams.get("q"));
    const contains = { contains: query, mode: "insensitive" as const };
    const users = await prisma.user.findMany({
      where: {
        isActive: true,
        AND: [
          { memberships: { some: { communityId: defaultId, approved: true } } },
          { memberships: { none: { communityId } } },
          { communityInvitationsReceived: { none: { communityId, status: "PENDING" } } },
          { OR: [{ name: contains }, { firstName: contains }, { lastName: contains }] },
        ],
      },
      select: {
        id: true, firstName: true, lastName: true, bio: true, email: true, showEmail: true,
        memberships: { where: { communityId: defaultId }, select: { joinedAt: true } },
      },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }, { id: "asc" }],
      take: 20,
    });
    return NextResponse.json(users.map(({ memberships, email, showEmail, ...user }) => ({
      ...user, email: showEmail ? email : null, joinedAt: memberships[0].joinedAt,
    })));
  } catch (error) {
    return apiError(error);
  }
}
