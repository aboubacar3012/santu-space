import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/server/auth";

export const UPLOAD_LIMITS = [
  { windowMs: 60_000, max: 10 },
  { windowMs: 24 * 60 * 60_000, max: 100 },
] as const;

const KIND = "upload-grant";

export type QuotaWindow = { windowMs: number; max: number };

export function isOverQuota(counts: number[], limits: readonly QuotaWindow[] = UPLOAD_LIMITS) {
  return limits.some((limit, index) => (counts[index] ?? 0) >= limit.max);
}

/** Compte les autorisations de dépôt récentes de l'utilisateur et en enregistre une nouvelle. */
export async function consumeUploadQuota(userId: string, communityId: string, now = Date.now()) {
  const counts = await Promise.all(UPLOAD_LIMITS.map((limit) => prisma.mutationReceipt.count({
    where: { userId, kind: KIND, createdAt: { gte: new Date(now - limit.windowMs) } },
  })));
  if (isOverQuota(counts)) throw new ApiError(429, "Trop de demandes d'envoi. Réessayez dans quelques instants.");
  const id = randomUUID();
  await prisma.mutationReceipt.create({
    data: { userId, key: `upload:${id}`, kind: KIND, scope: communityId, requestHash: "-", resourceId: id },
  });
}
