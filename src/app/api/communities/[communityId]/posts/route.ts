import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireMembership } from "@/lib/server/auth";
import { apiError, parseJson } from "@/lib/server/api-response";
import { postSchema } from "@/lib/server/schemas";
import { idempotentCreate } from "@/lib/server/idempotency";
import { verifyUpload } from "@/lib/server/uploads";

export async function GET(request: Request, { params }: { params: Promise<{ communityId: string }> }) {
  try {
    const { communityId } = await params;
    await requireMembership(communityId, request);
    const url = new URL(request.url);
    const categoryId = url.searchParams.get("categoryId");
    const sort = url.searchParams.get("sort") ?? "recent";
    const take = Math.min(Math.max(Number(url.searchParams.get("take")) || 12, 1), 30);
    const cursor = url.searchParams.get("cursor");
    const orderBy = sort === "popular"
      ? [{ likes: { _count: "desc" as const } }, { createdAt: "desc" as const }]
      : [{ pinned: "desc" as const }, { createdAt: "desc" as const }];
    const posts = await prisma.post.findMany({
      where: { communityId, ...(categoryId ? { categoryId } : {}) },
      take,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      orderBy,
      include: {
        category: true,
        likes: { select: { userId: true } },
        _count: { select: { comments: true } },
        comments: { take: 1, orderBy: { createdAt: "desc" }, select: { author: { select: { id: true, firstName: true, lastName: true } } } },
      },
    });
    return NextResponse.json({ items: posts, nextCursor: posts.length === take ? posts.at(-1)?.id ?? null : null });
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ communityId: string }> }) {
  try {
    const { communityId } = await params;
    const { userId } = await requireMembership(communityId, request);
    const input = await parseJson(request, postSchema);
    const category = await prisma.category.findFirst({ where: { id: input.categoryId, communityId }, select: { id: true } });
    if (!category) return NextResponse.json({ error: "Catégorie introuvable." }, { status: 422 });
    const { attachment, ...content } = input;
    const file = attachment ? await verifyUpload(attachment.key, "post-attachment", communityId, userId) : null;
    const post = await prisma.$transaction(async (tx) => {
      const include = { category: true, likes: { select: { userId: true } } } as const;
      return idempotentCreate(tx, request, userId, "post", communityId, input,
        () => tx.post.create({
          data: {
            ...content,
            ...(attachment && file ? { attachmentKey: file.key, attachmentName: attachment.name, attachmentType: file.type, attachmentSize: file.size } : {}),
            id: request.headers.get("Idempotency-Key") ?? undefined, communityId, authorId: userId,
          },
          include,
        }),
        (id) => tx.post.findUnique({ where: { id }, include }),
      );
    });
    return NextResponse.json(post, { status: 201 });
  } catch (error) {
    return apiError(error);
  }
}
