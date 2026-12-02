import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUserId, requireMembership } from "@/lib/server/auth";
import { apiError } from "@/lib/server/api-response";
import { fr } from "@/i18n/fr";

export async function POST(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  try {
    await getSessionUserId(request);
    const { postId } = await params;
    const post = await prisma.post.findUniqueOrThrow({ where: { id: postId }, select: { communityId: true, authorId: true } });
    const { userId } = await requireMembership(post.communityId, request);
    const result = await prisma.$transaction(async (tx) => {
      const created = await tx.postLike.createMany({ data: { postId, userId }, skipDuplicates: true });
      if (!created.count) {
        await tx.postLike.deleteMany({ where: { postId, userId } });
      } else if (post.authorId !== userId && !await tx.notification.findFirst({
        // Une seule notification par personne et par publication, même si le like est retiré puis remis.
        where: { postId, recipientId: post.authorId, actorId: userId, type: "LIKE" }, select: { id: true },
      })) {
        await tx.notification.create({ data: {
          communityId: post.communityId, postId, recipientId: post.authorId, actorId: userId,
          type: "LIKE", message: fr.notifications.likedPost,
        } });
      }
      return { liked: created.count > 0, likes: await tx.postLike.count({ where: { postId } }) };
    });
    return NextResponse.json(result);
  } catch (error) {
    return apiError(error);
  }
}
