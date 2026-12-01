import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUserId, requireMembership } from "@/lib/server/auth";
import { apiError } from "@/lib/server/api-response";

export async function POST(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  try {
    await getSessionUserId(request);
    const { postId } = await params;
    const post = await prisma.post.findUniqueOrThrow({ where: { id: postId }, select: { communityId: true } });
    const { userId } = await requireMembership(post.communityId, request);
    const created = await prisma.postLike.createMany({ data: { postId, userId }, skipDuplicates: true });
    if (!created.count) await prisma.postLike.deleteMany({ where: { postId, userId } });
    const likes = await prisma.postLike.count({ where: { postId } });
    return NextResponse.json({ liked: created.count > 0, likes });
  } catch (error) {
    return apiError(error);
  }
}
