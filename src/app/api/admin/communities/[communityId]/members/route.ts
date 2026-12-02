import { MembershipRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireMembership } from "@/lib/server/auth";
import { apiError } from "@/lib/server/api-response";

const pageSchema = z.coerce.number().int().min(1).max(10_000);
const pageSize = 20;

export async function GET(request: Request, { params }: { params: Promise<{ communityId: string }> }) {
  try {
    const { communityId } = await params;
    await requireMembership(communityId, request, [MembershipRole.ADMIN]);
    const page = pageSchema.parse(new URL(request.url).searchParams.get("page") ?? "1");
    const memberships = await prisma.membership.findMany({
      where: { communityId },
      select: {
        userId: true, role: true, approved: true, joinedAt: true,
        user: { select: { firstName: true, lastName: true, email: true, isActive: true } },
      },
      orderBy: [{ approved: "asc" }, { joinedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize + 1,
    });
    return NextResponse.json({ items: memberships.slice(0, pageSize), hasMore: memberships.length > pageSize });
  } catch (error) {
    return apiError(error);
  }
}
