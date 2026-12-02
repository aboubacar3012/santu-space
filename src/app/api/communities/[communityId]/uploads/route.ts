import { NextResponse } from "next/server";
import { MembershipRole } from "@prisma/client";
import { apiError, parseJson } from "@/lib/server/api-response";
import { requireMembership } from "@/lib/server/auth";
import { uploadRequestSchema } from "@/lib/server/schemas";
import { createUpload } from "@/lib/server/uploads";
import { consumeUploadQuota } from "@/lib/server/upload-quota";

export async function POST(request: Request, { params }: { params: Promise<{ communityId: string }> }) {
  try {
    const { communityId } = await params;
    const input = await parseJson(request, uploadRequestSchema);
    const adminOnly = ["community-logo", "community-banner", "lesson-video", "lesson-resource"];
    const roles = adminOnly.includes(input.kind)
      ? [MembershipRole.ADMIN]
      : [MembershipRole.ADMIN, MembershipRole.MODERATOR, MembershipRole.MEMBER];
    const { userId } = await requireMembership(communityId, request, roles);
    await consumeUploadQuota(userId, communityId);
    const upload = await createUpload({ kind: input.kind, communityId, userId, type: input.type, size: input.size });
    return NextResponse.json(upload, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return apiError(error);
  }
}
