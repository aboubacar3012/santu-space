import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, getSessionUserId, requireMembership } from "@/lib/server/auth";
import { apiError, parseJson } from "@/lib/server/api-response";
import { reportSchema } from "@/lib/server/schemas";

export async function POST(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  try {
    await getSessionUserId(request);
    const { postId } = await params;
    const post = await prisma.post.findUniqueOrThrow({ where: { id: postId }, select: { communityId: true, authorId: true } });
    const { userId } = await requireMembership(post.communityId, request);
    const input = await parseJson(request, reportSchema);
    if (post.authorId === userId) throw new ApiError(403, "Vous ne pouvez pas signaler votre propre publication.");
    const report = await prisma.$transaction(async (tx) => {
      const pending = await tx.report.findFirst({
        where: { postId, commentId: null, reporterId: userId, status: "PENDING" }, select: { id: true },
      });
      if (pending) throw new ApiError(409, "Vous avez déjà signalé cette publication.");
      return tx.report.create({ data: { communityId: post.communityId, postId, reporterId: userId, reason: input.reason } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json(report, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
