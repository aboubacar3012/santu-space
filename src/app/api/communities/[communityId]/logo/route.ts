import { MembershipRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiError } from "@/lib/server/api-response";
import { ApiError, requireMembership } from "@/lib/server/auth";
import { readLogo } from "@/lib/server/community-logo";

type Context = { params: Promise<{ communityId: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const { communityId } = await params;
    await requireMembership(communityId, request);
    const logo = await prisma.communityLogo.findUnique({ where: { communityId } });
    if (!logo) throw new ApiError(404, "Logo introuvable.");
    return new Response(new Uint8Array(logo.content), {
      headers: { "Content-Type": logo.contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    return apiError(error);
  }
}

export async function PUT(request: Request, { params }: Context) {
  try {
    const { communityId } = await params;
    await requireMembership(communityId, request, [MembershipRole.ADMIN]);
    const data = await readLogo(request);
    const logo = await prisma.communityLogo.upsert({
      where: { communityId },
      create: { communityId, ...data },
      update: data,
      select: { updatedAt: true },
    });
    return NextResponse.json({ logoUpdatedAt: logo.updatedAt });
  } catch (error) {
    return apiError(error);
  }
}
