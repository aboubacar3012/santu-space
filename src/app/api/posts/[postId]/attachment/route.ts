import { prisma } from "@/lib/prisma";
import { apiError } from "@/lib/server/api-response";
import { ApiError, getSessionUserId, requireMembership } from "@/lib/server/auth";
import { createDownloadUrl } from "@/lib/server/uploads";

export async function GET(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  try {
    await getSessionUserId(request);
    const { postId } = await params;
    const post = await prisma.post.findUnique({
      where: { id: postId },
      select: { communityId: true, attachmentKey: true, attachmentName: true },
    });
    if (!post) throw new ApiError(404, "Publication introuvable.");
    await requireMembership(post.communityId, request);
    if (!post.attachmentKey) throw new ApiError(404, "Pièce jointe introuvable.");
    const url = await createDownloadUrl(post.attachmentKey, { name: post.attachmentName ?? undefined });
    return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
