import assert from "node:assert/strict";
import { test } from "node:test";
import { prisma } from "../../src/lib/prisma";
import { idempotentCreate } from "../../src/lib/server/idempotency";
import { ApiError } from "../../src/lib/server/auth";

type Receipt = {
  userId: string;
  key: string;
  kind: string;
  scope: string;
  requestHash: string;
  resourceId: string;
};

function transaction() {
  const receipts = new Map<string, Receipt>();
  const delegate = new Proxy(prisma.mutationReceipt, {
    get(_target, property) {
      if (property === "findUnique") return async ({ where }: { where: { userId_key: { userId: string; key: string } } }) =>
        receipts.get(`${where.userId_key.userId}:${where.userId_key.key}`) ?? null;
      if (property === "create") return async ({ data }: { data: Receipt }) => {
        receipts.set(`${data.userId}:${data.key}`, data);
        return data;
      };
      throw new Error(`Opération non simulée : ${String(property)}`);
    },
  });
  const tx = new Proxy(prisma, {
    get(_target, property) {
      if (property === "$queryRaw") return async () => [];
      if (property === "mutationReceipt") return delegate;
      throw new Error(`Opération non simulée : ${String(property)}`);
    },
  });
  return tx;
}

const key = "550e8400-e29b-41d4-a716-446655440000";
const request = (value?: string) => new Request("http://localhost", {
  method: "POST",
  headers: value ? { "Idempotency-Key": value } : undefined,
});
const status = (expected: number) => (error: unknown) => error instanceof ApiError && error.status === expected;

test("une reprise identique renvoie la création initiale sans créer de doublon", async () => {
  const tx = transaction();
  let created = 0;
  const records = new Map<string, { id: string }>();
  const create = async () => {
    const item = { id: `post-${++created}` };
    records.set(item.id, item);
    return item;
  };
  const find = async (id: string) => records.get(id) ?? null;
  const execute = (user: string, value?: string) => idempotentCreate(tx, request(value), user, "post", "community", { title: "Test" }, create, find);
  assert.deepEqual(await execute("user-a", key), { id: "post-1" });
  assert.deepEqual(await execute("user-a", key), { id: "post-1" });
  assert.deepEqual(await execute("user-b", key), { id: "post-2" });
  assert.deepEqual(await execute("user-a"), { id: "post-3" });
  assert.equal(created, 3);
});

test("une clé invalide, réutilisée pour une autre opération ou dont le contenu a été supprimé est refusée", async () => {
  const tx = transaction();
  const create = async () => ({ id: "post-1" });
  const find = async () => null;
  const call = (header: string, kind = "post", scope = "community", input: unknown = { title: "Test" }) =>
    idempotentCreate(tx, request(header), "user", kind, scope, input, create, find);
  await assert.rejects(call("non-uuid"), status(422));
  assert.deepEqual(await call(key), { id: "post-1" });
  await assert.rejects(call(key, "comment"), status(409));
  await assert.rejects(call(key, "post", "autre"), status(409));
  await assert.rejects(call(key, "post", "community", { title: "Modifié" }), status(409));
  await assert.rejects(call(key), status(410));
});
