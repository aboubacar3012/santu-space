import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUserId, isManager, requireMembership } from "@/lib/server/auth";
import { apiError, parseJson } from "@/lib/server/api-response";
import { commentSchema } from "@/lib/server/schemas";

async function authorize(commentId: string, request: Request) {
  await getSessionUserId(request);
  const comment = await prisma.comment.findUniqueOrThrow({
    where: { id: commentId },
    include: { post: { select: { communityId: true } } },
  });
  const { userId, membership } = await requireMembership(comment.post.communityId, request);
  return { comment, userId, allowed: comment.authorId === userId || isManager(membership.role) };
}

export async function PATCH(request: Request, { params }: { params: Promise<{ commentId: string }> }) {
  try {
    const { commentId } = await params;
    const { comment, userId } = await authorize(commentId, request);
    if (comment.authorId !== userId) return NextResponse.json({ error: "Seul l’auteur peut modifier ce commentaire." }, { status: 403 });
    const { content } = await parseJson(request, commentSchema.pick({ content: true }));
    const updated = await prisma.comment.update({ where: { id: comment.id }, data: { content } });
    return NextResponse.json(updated);
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ commentId: string }> }) {
  try {
    const { commentId } = await params;
    const { comment, userId, allowed } = await authorize(commentId, request);
    if (!allowed) return NextResponse.json({ error: "Suppression refusée." }, { status: 403 });
    const result = await prisma.comment.deleteMany({
      where: {
        id: comment.id,
        ...(comment.authorId === userId ? { authorId: userId } : {
          reports: { some: { communityId: comment.post.communityId, status: "PENDING" } },
        }),
      },
    });
    if (!result.count) return NextResponse.json({ error: "Un signalement en attente est nécessaire pour supprimer ce commentaire." }, { status: 403 });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return apiError(error);
  }
}
