import { MembershipRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireMembership } from "@/lib/server/auth";
import { apiError, parseJson } from "@/lib/server/api-response";
import { communitySchema } from "@/lib/server/schemas";
import { memberDto } from "@/lib/server/serializers";

export async function GET(request: Request, { params }: { params: Promise<{ communityId: string }> }) {
  try {
    const { communityId } = await params;
    await requireMembership(communityId, request);
    const now = new Date();
    const recent = new Date(now.getTime() - 5 * 60_000);
    const community = await prisma.community.findUniqueOrThrow({
      where: { id: communityId },
      include: {
        categories: { orderBy: { order: "asc" } },
        logo: { select: { updatedAt: true } },
        memberships: {
          include: { user: { include: {
            _count: { select: { posts: { where: { communityId } } } },
            sessions: { where: { expiresAt: { gt: now }, updatedAt: { gte: recent } }, select: { id: true }, take: 1 },
          } } },
          where: { approved: true, user: { isActive: true } },
        },
      },
    });
    return NextResponse.json({
      ...community,
      memberships: undefined,
      logo: undefined,
      logoKey: undefined,
      bannerKey: undefined,
      logoUpdatedAt: (community.logoKey ? community.logoUpdatedAt : community.logo?.updatedAt) ?? null,
      members: community.memberships.map(({ role, joinedAt, user }) => ({
        ...memberDto(user),
        role: role.toLowerCase(),
        joinedAt,
        posts: user._count.posts,
        online: user.sessions.length > 0,
      })),
      memberCount: community.memberships.length,
      onlineCount: community.memberships.filter(({ user }) => user.sessions.length > 0).length,
      adminCount: community.memberships.filter(({ role }) => role === MembershipRole.ADMIN).length,
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ communityId: string }> }) {
  try {
    const { communityId } = await params;
    await requireMembership(communityId, request, [MembershipRole.ADMIN]);
    const data = await parseJson(request, communitySchema);
    const community = await prisma.community.update({ where: { id: communityId }, data });
    return NextResponse.json(community);
  } catch (error) {
    return apiError(error);
  }
}
