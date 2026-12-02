import type { Prisma } from "@prisma/client";

type UserView = Prisma.UserGetPayload<{ select: {
  id: true; firstName: true; lastName: true; email: true; phone: true; showEmail: true; showPhone: true; avatarColor: true; avatarKey: true; avatarUpdatedAt: true; bio: true;
} }>;

export function avatarUrl(user: { id: string; avatarKey: string | null; avatarUpdatedAt: Date | null }) {
  return user.avatarKey ? `/api/users/${user.id}/avatar?v=${user.avatarUpdatedAt?.getTime() ?? 0}` : undefined;
}

export function memberDto(user: UserView) {
  const name = `${user.firstName} ${user.lastName}`.trim();
  return {
    id: user.id,
    name,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.showEmail ? user.email : undefined,
    phone: user.showPhone ? user.phone : undefined,
    showEmail: user.showEmail,
    showPhone: user.showPhone,
    initials: `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase(),
    color: user.avatarColor,
    avatarUrl: avatarUrl(user),
    bio: user.bio ?? "",
  };
}
