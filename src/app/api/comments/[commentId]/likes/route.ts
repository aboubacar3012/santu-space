import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUserId, requireMembership } from "@/lib/server/auth";
import { apiError } from "@/lib/server/api-response";
import { fr } from "@/i18n/fr";

export async function POST(request: Request, { params }: { params: Promise<{ commentId: string }> }) {
  try {
    await getSessionUserId(request);
    const { commentId } = await params;
    const comment = await prisma.comment.findUniqueOrThrow({ where: { id: commentId }, include: { post: { select: { communityId: true } } } });
    const { userId } = await requireMembership(comment.post.communityId, request);
    const result = await prisma.$transaction(async (tx) => {
      const created = await tx.commentLike.createMany({ data: { commentId, userId }, skipDuplicates: true });
      if (!created.count) {
        await tx.commentLike.deleteMany({ where: { commentId, userId } });
      } else if (comment.authorId !== userId && !await tx.notification.findFirst({
        // Pas de nouvelle notification si le like est retiré puis remis.
        where: {
          postId: comment.postId, recipientId: comment.authorId, actorId: userId,
          type: "LIKE", message: fr.notifications.likedComment,
        },
        select: { id: true },
      })) {
        await tx.notification.create({ data: {
          communityId: comment.post.communityId, postId: comment.postId, recipientId: comment.authorId,
          actorId: userId, type: "LIKE", message: fr.notifications.likedComment,
        } });
      }
      return { liked: created.count > 0, likes: await tx.commentLike.count({ where: { commentId } }) };
    });
    return NextResponse.json(result);
  } catch (error) {
    return apiError(error);
  }
}
