import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError, getSessionUserId, requireMembership } from "@/lib/server/auth";
import { apiError, parseJson } from "@/lib/server/api-response";
import { reportSchema } from "@/lib/server/schemas";

export async function POST(request: Request, { params }: { params: Promise<{ commentId: string }> }) {
  try {
    await getSessionUserId(request);
    const { commentId } = await params;
    const comment = await prisma.comment.findUniqueOrThrow({
      where: { id: commentId },
      select: { postId: true, authorId: true, post: { select: { communityId: true } } },
    });
    const { userId } = await requireMembership(comment.post.communityId, request);
    const input = await parseJson(request, reportSchema);
    if (comment.authorId === userId) throw new ApiError(403, "Vous ne pouvez pas signaler votre propre commentaire.");
    const report = await prisma.$transaction(async (tx) => {
      const pending = await tx.report.findFirst({
        where: { commentId, reporterId: userId, status: "PENDING" }, select: { id: true },
      });
      if (pending) throw new ApiError(409, "Vous avez déjà signalé ce commentaire.");
      return tx.report.create({
        data: { communityId: comment.post.communityId, postId: comment.postId, commentId, reporterId: userId, reason: input.reason },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json(report, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
