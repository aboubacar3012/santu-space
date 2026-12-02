import { MembershipRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError, parseJson } from "@/lib/server/api-response";
import { ApiError, requireMembership } from "@/lib/server/auth";
import { logoSchema } from "@/lib/server/schemas";
import { createDownloadUrl, verifyUpload } from "@/lib/server/uploads";

type Context = { params: Promise<{ communityId: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const { communityId } = await params;
    await requireMembership(communityId, request);
    const community = await prisma.community.findUnique({ where: { id: communityId }, select: { bannerKey: true } });
    if (!community?.bannerKey) throw new ApiError(404, "Bannière introuvable.");
    const url = await createDownloadUrl(community.bannerKey, { inline: true });
    return new Response(null, {
      status: 302,
      headers: { Location: url, "Cache-Control": "private, max-age=240", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(request: Request, { params }: Context) {
  try {
    const { communityId } = await params;
    const { userId } = await requireMembership(communityId, request, [MembershipRole.ADMIN]);
    const { key } = await parseJson(request, logoSchema);
    await verifyUpload(key, "community-banner", communityId, userId);
    const community = await prisma.community.update({
      where: { id: communityId },
      data: { bannerKey: key, bannerUpdatedAt: new Date() },
      select: { bannerUpdatedAt: true },
    });
    return NextResponse.json({ bannerUpdatedAt: community.bannerUpdatedAt });
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const { communityId } = await params;
    await requireMembership(communityId, request, [MembershipRole.ADMIN]);
    await prisma.community.update({ where: { id: communityId }, data: { bannerKey: null, bannerUpdatedAt: null } });
    return NextResponse.json({ bannerUpdatedAt: null });
  } catch (error) {
    return apiError(error);
  }
}
