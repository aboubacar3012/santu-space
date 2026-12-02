import { MembershipRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUserId, isManager, requireMembership } from "@/lib/server/auth";
import { apiError, parseJson } from "@/lib/server/api-response";
import { postUpdateSchema } from "@/lib/server/schemas";

async function authorizePost(postId: string, request: Request) {
  await getSessionUserId(request);
  const post = await prisma.post.findUniqueOrThrow({ where: { id: postId }, select: { id: true, authorId: true, communityId: true } });
  const { userId, membership } = await requireMembership(post.communityId, request);
  if (post.authorId !== userId && !isManager(membership.role)) {
    return { post, allowed: false, membership };
  }
  return { post, allowed: true, membership };
}

export async function GET(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  try {
    await getSessionUserId(request);
    const { postId } = await params;
    const post = await prisma.post.findUniqueOrThrow({
      where: { id: postId },
      include: {
        category: true,
        likes: { select: { userId: true } },
        comments: { take: 1, orderBy: { createdAt: "desc" }, select: { author: { select: { id: true } } } },
        _count: { select: { comments: true } },
      },
    });
    const { membership } = await requireMembership(post.communityId, request);
    const hasPendingReport = isManager(membership.role) && !!await prisma.report.findFirst({
      where: { postId, commentId: null, status: "PENDING" }, select: { id: true },
    });
    return NextResponse.json({ ...post, hasPendingReport });
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  try {
    const { postId } = await params;
    const { post, allowed, membership } = await authorizePost(postId, request);
    if (!allowed) return NextResponse.json({ error: "Modification refusée." }, { status: 403 });
    const input = await parseJson(request, postUpdateSchema);
    const { userId } = await requireMembership(post.communityId, request);
    const editsContent = input.title !== undefined || input.content !== undefined || input.categoryId !== undefined || input.attachmentUrl !== undefined;
    if (editsContent && post.authorId !== userId) {
      return NextResponse.json({ error: "Seul l’auteur peut modifier cette publication." }, { status: 403 });
    }
    if (input.pinned !== undefined && membership.role !== MembershipRole.ADMIN && membership.role !== MembershipRole.MODERATOR) {
      return NextResponse.json({ error: "Épinglage réservé à l’équipe de modération." }, { status: 403 });
    }
    if (input.categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: input.categoryId, communityId: post.communityId },
        select: { id: true },
      });
      if (!category) return NextResponse.json({ error: "Catégorie introuvable." }, { status: 422 });
    }
    const updated = await prisma.post.update({ where: { id: post.id }, data: input });
    return NextResponse.json(updated);
  } catch (error) {
    return apiError(error);
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  try {
    const { postId } = await params;
    const { post, allowed } = await authorizePost(postId, request);
    if (!allowed) return NextResponse.json({ error: "Suppression refusée." }, { status: 403 });
    const { userId } = await requireMembership(post.communityId, request);
    const result = await prisma.post.deleteMany({
      where: {
        id: post.id,
        ...(post.authorId === userId ? { authorId: userId } : {
          reports: { some: { communityId: post.communityId, commentId: null, status: "PENDING" } },
        }),
      },
    });
    if (!result.count) return NextResponse.json({ error: "Un signalement en attente est nécessaire pour supprimer cette publication." }, { status: 403 });
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return apiError(error);
  }
}
