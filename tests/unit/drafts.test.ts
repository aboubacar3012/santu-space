import assert from "node:assert/strict";
import { test } from "node:test";
import { commentDraftsSchema, commentEditorSchema, postDraftsSchema, postEditorSchema } from "../../src/lib/drafts";

test("les brouillons en échec doivent conserver leur identité et leur contexte", () => {
  const post = {
    id: "550e8400-e29b-41d4-a716-446655440000", authorId: "u", categoryId: "c",
    title: "Titre", content: "Texte", excerpt: "Texte", createdAt: "2026-01-01",
    likes: 0, liked: false, commentCount: 0, pinned: false, status: "failed",
  };
  const comment = {
    id: post.id, postId: "p", authorId: "u", content: "Réponse",
    createdAt: "2026-01-01", parentId: null, likes: 0, status: "failed",
  };
  assert.equal(postDraftsSchema.safeParse([post]).success, true);
  assert.equal(commentDraftsSchema.safeParse([comment]).success, true);
  assert.equal(postDraftsSchema.safeParse([{ ...post, id: "invalide" }]).success, false);
  assert.equal(postDraftsSchema.safeParse([{ ...post, status: "sending" }]).success, false);
  assert.equal(commentDraftsSchema.safeParse([{ ...comment, parentId: 42 }]).success, false);
  assert.equal(commentDraftsSchema.safeParse([{ ...comment, postId: undefined }]).success, false);
});

test("chaque éditeur conserve au maximum un brouillon", () => {
  const editor = { title: "Titre", content: "Texte", categoryId: "c" };
  assert.equal(postEditorSchema.safeParse([editor]).success, true);
  assert.equal(postEditorSchema.safeParse([editor, editor]).success, false);
  assert.equal(commentEditorSchema.safeParse([]).success, true);
  assert.equal(commentEditorSchema.safeParse(["un", "deux"]).success, false);
});
