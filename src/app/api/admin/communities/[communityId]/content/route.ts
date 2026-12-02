import { MembershipRole } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireMembership } from "@/lib/server/auth";
import { apiError } from "@/lib/server/api-response";

const querySchema = z.object({
  type: z.enum(["posts", "comments"]),
  page: z.coerce.number().int().min(1).max(10_000),
});
const pageSize = 20;

export async function GET(request: Request, { params }: { params: Promise<{ communityId: string }> }) {
  try {
    const { communityId } = await params;
    await requireMembership(communityId, request, [MembershipRole.ADMIN]);
    const query = new URL(request.url).searchParams;
    const { type, page } = querySchema.parse({ type: query.get("type"), page: query.get("page") ?? "1" });
    const options = {
      orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
      skip: (page - 1) * pageSize,
      take: pageSize + 1,
    };
    const items = type === "posts"
      ? await prisma.post.findMany({
        ...options,
        where: { communityId },
        select: { id: true, title: true, createdAt: true, author: { select: { firstName: true, lastName: true } }, _count: { select: { reports: { where: { commentId: null, status: "PENDING" } } } } },
      })
      : await prisma.comment.findMany({
        ...options,
        where: { post: { communityId } },
        select: { id: true, content: true, postId: true, createdAt: true, author: { select: { firstName: true, lastName: true } }, _count: { select: { reports: { where: { status: "PENDING" } } } } },
      });
    return NextResponse.json({ items: items.slice(0, pageSize), hasMore: items.length > pageSize });
  } catch (error) {
    return apiError(error);
  }
}
