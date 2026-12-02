import assert from "node:assert/strict";
import { test } from "node:test";
import {
  commentSchema,
  communitySchema,
  postSchema,
  postUpdateSchema,
  profileSchema,
  reportReviewSchema,
  reportSchema,
} from "../../src/lib/server/schemas";

test("les publications respectent les limites et normalisent leur contenu", () => {
  const valid = { title: " abc ", content: " texte ", categoryId: "cat" };
  assert.deepEqual(postSchema.parse(valid), { title: "abc", content: "texte", categoryId: "cat" });
  assert.equal(postSchema.safeParse({ ...valid, title: "ab" }).success, false);
  assert.equal(postSchema.safeParse({ ...valid, title: "a".repeat(180), content: "a".repeat(10_000) }).success, true);
  assert.equal(postSchema.safeParse({ ...valid, title: "a".repeat(181) }).success, false);
  assert.equal(postSchema.safeParse({ ...valid, content: "a".repeat(10_001) }).success, false);
  assert.equal(postSchema.safeParse({ ...valid, categoryId: "" }).success, false);
  assert.equal(postSchema.safeParse({ ...valid, attachment: { key: "", name: "a.pdf" } }).success, false);
  assert.equal(postSchema.safeParse({ ...valid, attachment: null }).success, true);
  assert.deepEqual(postUpdateSchema.parse({ pinned: true }), { pinned: true });
  assert.equal(postUpdateSchema.safeParse({ pinned: "true" }).success, false);
});

test("les commentaires, signalements et paramètres respectent leurs limites", () => {
  assert.equal(commentSchema.safeParse({ content: "a".repeat(3000), parentId: null }).success, true);
  assert.equal(commentSchema.safeParse({ content: "a".repeat(3001) }).success, false);
  assert.equal(commentSchema.safeParse({ content: "ok", parentId: "" }).success, false);
  assert.equal(reportSchema.safeParse({ reason: "a".repeat(5) }).success, true);
  assert.equal(reportSchema.safeParse({ reason: "a".repeat(4) }).success, false);
  assert.equal(reportSchema.safeParse({ reason: "a".repeat(501) }).success, false);
  assert.equal(reportReviewSchema.safeParse({ status: "REVIEWED" }).success, true);
  assert.equal(reportReviewSchema.safeParse({ status: "PENDING" }).success, false);
  const community = { name: "ab", description: "a".repeat(10) };
  assert.equal(communitySchema.safeParse(community).success, true);
  assert.equal(communitySchema.safeParse({ ...community, description: "a".repeat(1001) }).success, false);
  assert.equal(communitySchema.safeParse({ ...community, name: "a".repeat(121) }).success, false);
  assert.equal(communitySchema.safeParse({ ...community, bannerUrl: "invalide" }).success, false);
});

test("le profil exige des coordonnées et choix de visibilité valides", () => {
  const valid = { firstName: " Awa ", lastName: " Diallo ", email: " TEST@EXAMPLE.INVALID ", showEmail: false, showPhone: true };
  const profile = profileSchema.parse({ ...valid, phone: " 123 " });
  assert.equal(profile.firstName, "Awa");
  assert.equal(profile.email, "test@example.invalid");
  assert.equal(profile.phone, "123");
  assert.equal(profileSchema.safeParse({ ...valid, firstName: " " }).success, false);
  assert.equal(profileSchema.safeParse({ ...valid, email: "invalide" }).success, false);
  assert.equal(profileSchema.safeParse({ ...valid, phone: "1".repeat(33) }).success, false);
  assert.equal(profileSchema.safeParse({ ...valid, showEmail: undefined }).success, false);
});
