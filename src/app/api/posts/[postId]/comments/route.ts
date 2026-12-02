import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUserId, isManager, requireMembership } from "@/lib/server/auth";
import { apiError, parseJson } from "@/lib/server/api-response";
import { commentSchema } from "@/lib/server/schemas";
import { fr } from "@/i18n/fr";
import { idempotentCreate } from "@/lib/server/idempotency";

export async function GET(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  try {
    await getSessionUserId(request);
    const { postId } = await params;
    const post = await prisma.post.findUniqueOrThrow({ where: { id: postId }, select: { communityId: true } });
    const { membership } = await requireMembership(post.communityId, request);
    const comments = await prisma.comment.findMany({
      where: { postId },
      orderBy: { createdAt: "asc" },
      include: {
        likes: { select: { userId: true } },
        _count: { select: { reports: { where: { communityId: post.communityId, status: "PENDING" } } } },
      },
    });
    return NextResponse.json(comments.map(({ _count, ...comment }) => ({
      ...comment, hasPendingReport: isManager(membership.role) && _count.reports > 0,
    })));
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  try {
    await getSessionUserId(request);
    const { postId } = await params;
    const post = await prisma.post.findUniqueOrThrow({ where: { id: postId }, select: { communityId: true, authorId: true } });
    const { userId } = await requireMembership(post.communityId, request);
    const input = await parseJson(request, commentSchema);
    let parentAuthorId: string | undefined;
    if (input.parentId) {
      const parent = await prisma.comment.findFirst({ where: { id: input.parentId, postId }, select: { parentId: true, authorId: true } });
      if (!parent) return NextResponse.json({ error: "Commentaire parent introuvable." }, { status: 422 });
      if (parent.parentId) return NextResponse.json({ error: "Deux niveaux de réponse maximum." }, { status: 422 });
      parentAuthorId = parent.authorId;
    }
    const comment = await prisma.$transaction(async (tx) => {
      return idempotentCreate(tx, request, userId, "comment", postId, input, async () => {
      const created = await tx.comment.create({
        data: { id: request.headers.get("Idempotency-Key") ?? undefined, postId, authorId: userId, ...input },
        include: { likes: { select: { userId: true } } },
      });
      const recipients = new Set([post.authorId, ...(parentAuthorId ? [parentAuthorId] : [])]);
      for (const recipientId of recipients) {
        if (recipientId !== userId) {
          await tx.notification.create({
            data: {
              communityId: post.communityId, postId, recipientId, actorId: userId,
              type: "REPLY",
              message: recipientId === parentAuthorId ? fr.notifications.repliedComment : fr.notifications.commentedPost,
            },
          });
        }
      }
      return created;
      }, (id) => tx.comment.findUnique({ where: { id }, include: { likes: { select: { userId: true } } } }));
    });
    return NextResponse.json(comment, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
