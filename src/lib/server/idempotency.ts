import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { ApiError } from "@/lib/server/auth";

export async function idempotentCreate<T extends { id: string }>(
  tx: Prisma.TransactionClient,
  request: Request,
  userId: string,
  kind: string,
  scope: string,
  input: unknown,
  create: () => Promise<T>,
  find: (id: string) => Promise<T | null>,
): Promise<T> {
  const rawKey = request.headers.get("Idempotency-Key");
  if (!rawKey) return create();
  const parsed = z.uuid().safeParse(rawKey);
  if (!parsed.success) throw new ApiError(422, "Clé de reprise invalide.");
  const key = parsed.data;
  const requestHash = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${userId}:${key}`}, 0))::text AS locked`;
  const receipt = await tx.mutationReceipt.findUnique({ where: { userId_key: { userId, key } } });
  if (receipt) {
    if (receipt.kind !== kind || receipt.scope !== scope || receipt.requestHash !== requestHash) {
      throw new ApiError(409, "Cette clé de reprise correspond à une autre opération.");
    }
    const existing = await find(receipt.resourceId);
    if (!existing) throw new ApiError(410, "Le contenu de cette opération a été supprimé.");
    return existing;
  }
  const created = await create();
  await tx.mutationReceipt.create({ data: { userId, key, kind, scope, requestHash, resourceId: created.id } });
  return created;
}
