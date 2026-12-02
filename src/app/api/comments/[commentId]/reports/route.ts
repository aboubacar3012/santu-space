import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUserId, requireMembership } from "@/lib/server/auth";
import { apiError, parseJson } from "@/lib/server/api-response";
import { reportSchema } from "@/lib/server/schemas";

export async function POST(request: Request, { params }: { params: Promise<{ commentId: string }> }) {
  try {
    await getSessionUserId(request);
    const { commentId } = await params;
    const comment = await prisma.comment.findUniqueOrThrow({
      where: { id: commentId },
      select: { postId: true, post: { select: { communityId: true } } },
    });
    const { userId } = await requireMembership(comment.post.communityId, request);
    const input = await parseJson(request, reportSchema);
    const report = await prisma.report.create({
      data: { communityId: comment.post.communityId, postId: comment.postId, commentId, reporterId: userId, reason: input.reason },
    });
    return NextResponse.json(report, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
