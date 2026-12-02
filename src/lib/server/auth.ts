import { MembershipRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export async function getSessionUserId(request: Request) {
  if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const origin = request.headers.get("origin");
    const expected = process.env.BETTER_AUTH_URL;
    if (!expected || origin !== new URL(expected).origin) {
      throw new ApiError(403, "Origine de la requête invalide.");
    }
  }
  const session = await auth.api.getSession({
    headers: request.headers,
    query: { disableRefresh: true },
  });
  if (!session) throw new ApiError(401, "Connexion requise.");
  const user = await prisma.user.findUnique({ where: { id: session.user.id }, select: { isActive: true } });
  if (!user?.isActive) throw new ApiError(401, "Connexion requise.");
  return session.user.id;
}

export async function requireMembership(communityId: string, request: Request, roles: MembershipRole[] = [
  MembershipRole.ADMIN,
  MembershipRole.MODERATOR,
  MembershipRole.MEMBER,
]) {
  const userId = await getSessionUserId(request);
  const membership = await prisma.membership.findUnique({
    where: { userId_communityId: { userId, communityId } },
  });
  if (!membership?.approved || !roles.includes(membership.role)) {
    throw new ApiError(403, "Accès refusé pour cette communauté.");
  }
  return { userId, membership };
}

export function isManager(role: MembershipRole) {
  return role === MembershipRole.ADMIN || role === MembershipRole.MODERATOR;
}
