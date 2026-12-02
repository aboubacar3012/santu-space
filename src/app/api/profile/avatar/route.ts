import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, parseJson } from "@/lib/server/api-response";
import { ApiError, requireMembership } from "@/lib/server/auth";
import { logoSchema } from "@/lib/server/schemas";
import { avatarUrl } from "@/lib/server/serializers";
import { verifyUpload } from "@/lib/server/uploads";

async function currentMember(request: Request) {
  const communityId = new URL(request.url).searchParams.get("communityId") || process.env.SANTU_COMMUNITY_ID;
  if (!communityId) throw new ApiError(503, "Communauté non configurée.");
  const { userId } = await requireMembership(communityId, request);
  return { communityId, userId };
}

const select = { id: true, avatarKey: true, avatarUpdatedAt: true } as const;

export async function PUT(request: Request) {
  try {
    const { communityId, userId } = await currentMember(request);
    const { key } = await parseJson(request, logoSchema);
    await verifyUpload(key, "user-avatar", communityId, userId);
    const user = await prisma.user.update({ where: { id: userId }, data: { avatarKey: key, avatarUpdatedAt: new Date() }, select });
    return NextResponse.json({ avatarUrl: avatarUrl(user) });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const { userId } = await currentMember(request);
    await prisma.user.update({ where: { id: userId }, data: { avatarKey: null, avatarUpdatedAt: null } });
    return NextResponse.json({ avatarUrl: null });
  } catch (error) {
    return apiError(error);
  }
}
