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
    const community = await prisma.community.findUnique({
      where: { id: communityId },
      select: { logoKey: true, logo: { select: { content: true, contentType: true } } },
    });
    const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
    if (community?.logoKey) {
      const url = await createDownloadUrl(community.logoKey, { inline: true });
      return new Response(null, { status: 302, headers: { ...headers, Location: url } });
    }
    // Logos enregistrés en base avant le passage à S3.
    if (!community?.logo) throw new ApiError(404, "Logo introuvable.");
    return new Response(new Uint8Array(community.logo.content), {
      headers: { ...headers, "Content-Type": community.logo.contentType },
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
    await verifyUpload(key, "community-logo", communityId, userId);
    const community = await prisma.community.update({
      where: { id: communityId },
      data: { logoKey: key, logoUpdatedAt: new Date() },
      select: { logoUpdatedAt: true },
    });
    return NextResponse.json({ logoUpdatedAt: community.logoUpdatedAt });
  } catch (error) {
    return apiError(error);
  }
}
