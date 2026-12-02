import { apiError } from "@/lib/server/api-response";
import { ApiError, requireMembership } from "@/lib/server/auth";
import { createDownloadUrl, isLessonFileKey } from "@/lib/server/uploads";

const VIDEO_TTL_SECONDS = 3600;

export async function GET(request: Request, { params }: { params: Promise<{ communityId: string }> }) {
  try {
    const { communityId } = await params;
    await requireMembership(communityId, request);
    const search = new URL(request.url).searchParams;
    const key = search.get("key") ?? "";
    if (!isLessonFileKey(key, communityId)) throw new ApiError(404, "Fichier introuvable.");
    const inline = search.get("inline") === "1";
    const url = await createDownloadUrl(key, { name: search.get("name") ?? undefined, inline, ttl: inline ? VIDEO_TTL_SECONDS : undefined });
    return new Response(null, { status: 302, headers: { Location: url, "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
