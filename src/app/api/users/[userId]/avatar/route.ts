import { prisma } from "@/lib/prisma";
import { apiError } from "@/lib/server/api-response";
import { ApiError, getSessionUserId } from "@/lib/server/auth";
import { createDownloadUrl } from "@/lib/server/uploads";

export async function GET(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  try {
    const { userId } = await params;
    const viewerId = await getSessionUserId(request);
    // Une photo n'est visible que par soi-même ou par les membres d'une communauté commune.
    const visible = viewerId === userId || await prisma.membership.findFirst({
      where: { userId, approved: true, community: { memberships: { some: { userId: viewerId, approved: true } } } },
      select: { id: true },
    });
    const user = visible ? await prisma.user.findUnique({ where: { id: userId }, select: { avatarKey: true } }) : null;
    if (!user?.avatarKey) throw new ApiError(404, "Photo introuvable.");
    const url = await createDownloadUrl(user.avatarKey, { inline: true });
    return new Response(null, {
      status: 302,
      headers: { Location: url, "Cache-Control": "private, max-age=240", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    return apiError(error);
  }
}
