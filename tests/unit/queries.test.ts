import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AdminManagement } from "../../src/components/admin/AdminManagement";
import { Loader } from "../../src/components/shared/Loader";
import { Upcoming } from "../../src/components/shared/Upcoming";
import { CommentThread } from "../../src/components/comments/CommentThread";
import { SearchBar } from "../../src/components/search/SearchBar";
import { fr } from "../../src/i18n/fr";
import { queries, updatePostCaches } from "../../src/lib/queries";
import { resolveAuthor } from "../../src/lib/utils";
import type { Comment, Member, Post } from "../../src/types";

test("les lectures simultanées partagent le cache et son invalidation recharge les données", async (t) => {
  const previous = process.env.NEXT_PUBLIC_COMMUNITY_ID;
  process.env.NEXT_PUBLIC_COMMUNITY_ID = "test-community";
  t.after(() => {
    mock.restoreAll();
    if (previous === undefined) delete process.env.NEXT_PUBLIC_COMMUNITY_ID;
    else process.env.NEXT_PUBLIC_COMMUNITY_ID = previous;
  });
  let calls = 0;
  mock.method(globalThis, "fetch", async () => {
    calls++;
    return Response.json({ name: `Communauté ${calls}`, members: [], categories: [] });
  });
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: false } } });
  const [first, second] = await Promise.all([
    client.fetchQuery(queries.community()), client.fetchQuery(queries.community()),
  ]);
  assert.equal(calls, 1);
  assert.equal(first.name, second.name);
  await client.invalidateQueries({ queryKey: queries.community().queryKey });
  const refreshed = await client.fetchQuery(queries.community());
  assert.equal(calls, 2);
  assert.equal(refreshed.name, "Communauté 2");
  client.clear();
  assert.equal(client.getQueryData(queries.community().queryKey), undefined);
});

test("une modification synchronise le fil et le détail sans modifier les autres utilisateurs", () => {
  const client = new QueryClient();
  const post: Post = {
    id: "p1", authorId: "a1", categoryId: "c1", title: "Test", content: "Contenu",
    excerpt: "Contenu", createdAt: "2026-01-01", likes: 0, liked: false,
    commentCount: 0, pinned: false,
  };
  client.setQueryData(queries.posts("u1").queryKey, [post]);
  client.setQueryData(queries.post("p1", "u1").queryKey, post);
  client.setQueryData(queries.posts("u2").queryKey, [post]);
  updatePostCaches(client, "u1", "p1", (item) => ({ ...item, likes: 1, liked: true }));
  assert.equal(client.getQueryData(queries.posts("u1").queryKey)?.[0].likes, 1);
  assert.equal(client.getQueryData(queries.post("p1", "u1").queryKey)?.liked, true);
  assert.equal(client.getQueryData(queries.posts("u2").queryKey)?.[0].likes, 0);
  client.clear();
});

test("le loader annonce le chargement avec ou sans skeleton", () => {
  const plain = renderToStaticMarkup(createElement(Loader, { label: "Chargement" }));
  const skeleton = renderToStaticMarkup(createElement(Loader, { label: "Chargement" }, createElement("i", { "aria-hidden": true })));
  for (const html of [plain, skeleton]) {
    assert.match(html, /role="status"/);
    assert.match(html, /aria-busy="true"/);
    assert.match(html, /Chargement/);
  }
  assert.match(plain, /class="loader-ring" aria-hidden="true"/);
  assert.doesNotMatch(skeleton, /class="loader-ring"/);
  assert.match(skeleton, /class="sr-only">Chargement/);
});

test("la recherche mobile annonce son état et son champ associé", () => {
  const client = new QueryClient();
  const html = renderToStaticMarkup(
    createElement(QueryClientProvider, { client }, createElement(SearchBar)),
  );
  assert.match(html, /aria-label="Ouvrir la recherche"/);
  assert.match(html, /aria-expanded="false" aria-controls="global-search"/);
  assert.match(html, /id="global-search"/);
});

test("les outils des membres ne comprennent pas les listes de publications et commentaires", () => {
  const client = new QueryClient();
  const members = renderToStaticMarkup(
    createElement(QueryClientProvider, { client },
      createElement(AdminManagement, { currentUserId: "user" })),
  );
  assert.match(members, /Demandes et membres/);
  assert.match(members, /Inviter des membres de Santu Space/);
  assert.doesNotMatch(members, /<h2>Publications<\/h2>|<h2>Commentaires<\/h2>/);
});

test("les fonctionnalités à venir sont masquées en production", (t) => {
  const previous = process.env.NODE_ENV;
  t.after(() => {
    if (previous === undefined) Reflect.deleteProperty(process.env, "NODE_ENV");
    else Object.assign(process.env, { NODE_ENV: previous });
  });
  const render = () => renderToStaticMarkup(createElement(Upcoming, null, createElement("span", null, "Bientôt")));
  Object.assign(process.env, { NODE_ENV: "development" });
  assert.match(render(), /Bientôt/);
  Object.assign(process.env, { NODE_ENV: "production" });
  assert.equal(render(), "");
});

test("les commentaires d'auteurs indisponibles restent visibles et ne changent pas d'auteur", async () => {
  const user: Member = {
    id: "connected", name: "Membre connecté", firstName: "Membre", lastName: "Connecté",
    showEmail: false, showPhone: false, role: "member", joinedAt: "2026-01-01",
    initials: "MC", color: "lagon", online: true, posts: 0, bio: "",
  };
  const comments: Comment[] = [
    { id: "parent", postId: "p", authorId: "missing-parent", content: "Commentaire conservé", createdAt: "2026-01-01", parentId: null, likes: 0 },
    { id: "reply", postId: "p", authorId: "missing-reply", content: "Réponse conservée", createdAt: "2026-01-01", parentId: "parent", likes: 0 },
  ];
  assert.equal(resolveAuthor([user], "missing-parent").id, "missing-parent");
  assert.equal(resolveAuthor([user], "missing-parent").role, undefined);
  assert.equal(resolveAuthor([user], user.id), user);
  const noop = async () => {};
  const html = renderToStaticMarkup(createElement(CommentThread, {
    comments, members: [user], user, draftPrefix: "test", onReply: noop, onRetry: noop, onLike: noop, onEdit: noop, onDelete: noop, onDiscard: noop, onReport: noop,
  }));
  assert.match(html, /Commentaire conservé/);
  assert.match(html, /Réponse conservée/);
  assert.equal(html.split(fr.post.anonymous).length - 1 >= 2, true);
  assert.doesNotMatch(html, /Membre connecté/);
  assert.doesNotMatch(html, /Modifier|Supprimer/);
});

test("la modération d'un commentaire exige un signalement en attente, sauf pour son auteur", () => {
  const user: Member = {
    id: "manager", name: "Modérateur", firstName: "Modérateur", lastName: "",
    showEmail: false, showPhone: false, role: "moderator", joinedAt: "2026-01-01",
    initials: "M", color: "lagon", online: false, posts: 0, bio: "",
  };
  const comment: Comment = { id: "c", postId: "p", authorId: "other", content: "Contenu", createdAt: "2026-01-01", parentId: null, likes: 0 };
  const noop = async () => {};
  const render = (item: Comment) => renderToStaticMarkup(createElement(CommentThread, {
    comments: [item], members: [user], user, draftPrefix: "test",
    onReply: noop, onRetry: noop, onLike: noop, onEdit: noop, onDelete: noop, onDiscard: noop, onReport: noop,
  }));
  assert.doesNotMatch(render(comment), /Supprimer/);
  assert.match(render({ ...comment, hasPendingReport: true }), /Supprimer/);
  assert.match(render({ ...comment, authorId: user.id }), /Supprimer/);
  assert.match(render(comment), /Signaler/);
});
