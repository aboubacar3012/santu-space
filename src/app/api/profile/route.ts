import { NextResponse } from "next/server";
import { ApiError, getSessionUserId, requireMembership } from "@/lib/server/auth";
import { apiError, parseJson } from "@/lib/server/api-response";
import { profileSchema } from "@/lib/server/schemas";
import { avatarUrl } from "@/lib/server/serializers";
import { prisma } from "@/lib/prisma";

function profileSelect(communityId: string) {
  return {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  showEmail: true,
  showPhone: true,
  avatarColor: true,
  avatarKey: true,
  avatarUpdatedAt: true,
  bio: true,
  createdAt: true,
  memberships: {
    where: { communityId },
    select: { role: true, joinedAt: true },
    take: 1,
  },
  _count: { select: { posts: { where: { communityId } } } },
  } as const;
}

async function profileCommunity(request: Request) {
  const communityId = new URL(request.url).searchParams.get("communityId") || process.env.SANTU_COMMUNITY_ID;
  if (!communityId) throw new ApiError(503, "Communauté non configurée.");
  await requireMembership(communityId, request);
  return communityId;
}

function profileDto(user: {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  showEmail: boolean;
  showPhone: boolean;
  avatarColor: string;
  avatarKey: string | null;
  avatarUpdatedAt: Date | null;
  bio: string | null;
  createdAt: Date;
  isActive: boolean;
  memberships: { role: string; joinedAt: Date }[];
  _count: { posts: number };
}) {
  const membership = user.memberships[0];
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    name: `${user.firstName} ${user.lastName}`.trim(),
    email: user.email,
    phone: user.phone,
    showEmail: user.showEmail,
    showPhone: user.showPhone,
    initials: `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase(),
    color: user.avatarColor,
    avatarUrl: avatarUrl(user),
    bio: user.bio ?? "",
    role: membership?.role.toLowerCase() ?? "member",
    joinedAt: membership?.joinedAt ?? user.createdAt,
    posts: user._count.posts,
    online: user.isActive,
  };
}

export async function GET(request: Request) {
  try {
    const userId = await getSessionUserId(request);
    const communityId = await profileCommunity(request);
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { ...profileSelect(communityId), isActive: true } });
    if (!user) return NextResponse.json({ error: "Profil introuvable." }, { status: 404 });
    return NextResponse.json(profileDto(user));
  } catch (error) {
    return apiError(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const userId = await getSessionUserId(request);
    const communityId = await profileCommunity(request);
    const input = await parseJson(request, profileSchema);
    const existing = await prisma.user.findFirst({
      where: { id: { not: userId }, email: { equals: input.email, mode: "insensitive" } },
      select: { id: true },
    });
    if (existing) return NextResponse.json({ error: "Cette opération entre en conflit avec des données existantes." }, { status: 409 });
    const user = await prisma.user.update({ where: { id: userId }, data: { ...input, name: `${input.firstName} ${input.lastName}` }, select: { ...profileSelect(communityId), isActive: true } });
    return NextResponse.json(profileDto(user));
  } catch (error) {
    return apiError(error);
  }
}
