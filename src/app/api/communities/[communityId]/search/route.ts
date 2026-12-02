import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireMembership } from "@/lib/server/auth";
import { apiError } from "@/lib/server/api-response";

export async function GET(request: Request, { params }: { params: Promise<{ communityId: string }> }) {
  try {
    const { communityId } = await params;
    await requireMembership(communityId, request);
    const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
    if (query.length < 2 || query.length > 100) {
      return NextResponse.json({ error: "La recherche doit contenir entre 2 et 100 caractères." }, { status: 422 });
    }
    const contains = { contains: query, mode: "insensitive" as const };
    const [posts, comments, memberships] = await Promise.all([
      prisma.post.findMany({
        where: { communityId, OR: [{ title: contains }, { content: contains }] },
        select: { id: true, title: true }, orderBy: { createdAt: "desc" }, take: 8,
      }),
      prisma.comment.findMany({
        where: { post: { communityId }, content: contains },
        select: { id: true, postId: true, content: true }, orderBy: { createdAt: "desc" }, take: 8,
      }),
      prisma.membership.findMany({
        where: { communityId, approved: true, user: { isActive: true, OR: [{ name: contains }, { firstName: contains }, { lastName: contains }] } },
        select: { user: { select: { id: true, firstName: true, lastName: true } } }, take: 8,
      }),
    ]);
    return NextResponse.json({
      posts,
      comments,
      members: memberships.map(({ user }) => ({ id: user.id, name: `${user.firstName} ${user.lastName}`.trim() })),
    });
  } catch (error) {
    return apiError(error);
  }
}
