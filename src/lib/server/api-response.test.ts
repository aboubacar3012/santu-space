import assert from "node:assert/strict";
import { test } from "node:test";
import { Prisma } from "@prisma/client";
import { apiError, parseJson } from "./api-response";
import { postSchema, commentSchema } from "./schemas";
import { memberDto } from "./serializers";
import { assertCategoryOwnership, assertUniqueCategoryIds } from "./category-access";

test("refuse un corps JSON mal formé avec une erreur client", async () => {
  const request = new Request("http://localhost", { method: "POST", body: "{" });
  await assert.rejects(parseJson(request, postSchema), (error) => apiError(error).status === 400);
});

test("valide les publications et commentaires avant écriture", () => {
  assert.equal(postSchema.safeParse({ title: "  ", content: "texte", categoryId: "1" }).success, false);
  assert.equal(commentSchema.safeParse({ content: "  " }).success, false);
  assert.equal(commentSchema.safeParse({ content: " réponse ", parentId: "1" }).success, true);
});

test("traduit les conflits et éléments absents de Prisma sans révéler les détails", async () => {
  for (const [code, status] of [["P2002", 409], ["P2003", 409], ["P2025", 404]] as const) {
    const response = apiError(new Prisma.PrismaClientKnownRequestError("détail interne", { code, clientVersion: "test" }));
    assert.equal(response.status, status);
    assert.doesNotMatch(JSON.stringify(await response.json()), /détail interne/);
  }
});

test("masque les coordonnées privées dans les profils publics", () => {
  const user = {
    id: "1", firstName: "Awa", lastName: "Diallo", email: "private@example.test",
    phone: "123", showEmail: false, showPhone: false, avatarColor: "lagon", bio: null,
  };
  const hidden = memberDto(user);
  assert.equal(hidden.email, undefined);
  assert.equal(hidden.phone, undefined);
  const visible = memberDto({ ...user, showEmail: true, showPhone: true });
  assert.equal(visible.email, user.email);
  assert.equal(visible.phone, user.phone);
});

test("refuse les catégories étrangères ou répétées", () => {
  assert.throws(() => assertCategoryOwnership(["locale", "étrangère"], ["locale"]));
  assert.throws(() => assertUniqueCategoryIds(["locale", "locale"]));
  assert.doesNotThrow(() => {
    assertUniqueCategoryIds(["locale"]);
    assertCategoryOwnership(["locale"], ["locale"]);
  });
});
