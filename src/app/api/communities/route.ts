import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUserId } from "@/lib/server/auth";
import { apiError } from "@/lib/server/api-response";

export async function GET(request: Request) {
  try {
    const userId = await getSessionUserId(request);
    const memberships = await prisma.membership.findMany({
      where: { userId, approved: true },
      select: { community: { select: { id: true, name: true } } },
      orderBy: { joinedAt: "asc" },
    });
    return NextResponse.json(memberships.map(({ community }) => community));
  } catch (error) {
    return apiError(error);
  }
}
