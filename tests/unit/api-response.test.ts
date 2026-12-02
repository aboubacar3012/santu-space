import assert from "node:assert/strict";
import { test } from "node:test";
import { Prisma } from "@prisma/client";
import { apiError, parseJson } from "../../src/lib/server/api-response";
import { postSchema, commentSchema, profileSchema } from "../../src/lib/server/schemas";
import { memberDto } from "../../src/lib/server/serializers";
import { assertCategoryOwnership, assertUniqueCategoryIds } from "../../src/lib/server/category-access";
import { authIpAddressHeaders } from "../../src/lib/auth";
import { spawnSync } from "node:child_process";

test("refuse un corps JSON mal formé avec une erreur client", async () => {
  const request = new Request("http://localhost", { method: "POST", body: "{" });
  await assert.rejects(parseJson(request, postSchema), (error) => apiError(error).status === 400);
});

test("valide les publications et commentaires avant écriture", () => {
  assert.equal(postSchema.safeParse({ title: "  ", content: "texte", categoryId: "1" }).success, false);
  assert.equal(commentSchema.safeParse({ content: "  " }).success, false);
  assert.equal(commentSchema.safeParse({ content: " réponse ", parentId: "1" }).success, true);
});

test("normalise l'adresse du profil avant enregistrement", () => {
  const profile = profileSchema.parse({
    firstName: "Awa", lastName: "Diallo", email: "  Awa.Diallo@EXAMPLE.test  ",
    showEmail: false, showPhone: false,
  });
  assert.equal(profile.email, "awa.diallo@example.test");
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
    avatarKey: null, avatarUpdatedAt: null,
  };
  const hidden = memberDto(user);
  assert.equal(hidden.email, undefined);
  assert.equal(hidden.phone, undefined);
  const visible = memberDto({ ...user, showEmail: true, showPhone: true });
  assert.equal(visible.email, user.email);
  assert.equal(visible.phone, user.phone);
  assert.equal(hidden.avatarUrl, undefined);
  const photo = memberDto({ ...user, avatarKey: "k.png", avatarUpdatedAt: new Date(5) });
  assert.equal(photo.avatarUrl, "/api/users/1/avatar?v=5");
});

test("refuse les catégories étrangères ou répétées", () => {
  assert.throws(() => assertCategoryOwnership(["locale", "étrangère"], ["locale"]));
  assert.throws(() => assertUniqueCategoryIds(["locale", "locale"]));
  assert.doesNotThrow(() => {
    assertUniqueCategoryIds(["locale"]);
    assertCategoryOwnership(["locale"], ["locale"]);
  });
});

test("les en-têtes IP ne sont fiables que dans les déploiements Vercel", () => {
  assert.deepEqual(authIpAddressHeaders("production"), ["x-vercel-forwarded-for"]);
  assert.deepEqual(authIpAddressHeaders("preview"), ["x-vercel-forwarded-for"]);
  assert.deepEqual(authIpAddressHeaders("development"), []);
});

test("la configuration Vercel refuse une production incohérente", () => {
  const env = {
    ...process.env,
    VERCEL_ENV: "production",
    DATABASE_URL: "postgresql://test:test@localhost/test",
    SANTU_COMMUNITY_ID: "community",
    NEXT_PUBLIC_COMMUNITY_ID: "community",
    BETTER_AUTH_URL: "https://example.test",
    BETTER_AUTH_SECRET: "a".repeat(32),
  };
  const check = (variables: NodeJS.ProcessEnv) => spawnSync(
    process.execPath, ["--import", "tsx", "--eval", "import('./next.config.ts')"],
    { env: variables, encoding: "utf8" },
  );
  assert.equal(check(env).status, 0);
  assert.notEqual(check({ ...env, NEXT_PUBLIC_COMMUNITY_ID: "other" }).status, 0);
  assert.notEqual(check({ ...env, BETTER_AUTH_URL: "http://example.test" }).status, 0);
  assert.notEqual(check({ ...env, BETTER_AUTH_SECRET: "court" }).status, 0);
});

test("le seed de démonstration exige une autorisation explicite en production", () => {
  const result = spawnSync(process.execPath, ["--import", "tsx", "prisma/seed.ts"], {
    env: {
      ...process.env,
      NODE_ENV: "production",
      DATABASE_URL: "postgresql://test:test@localhost/test",
      SANTU_ALLOW_DEMO_SEED: "",
    },
    encoding: "utf8",
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Seed de démonstration refusé/);
});
