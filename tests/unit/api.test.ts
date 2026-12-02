import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { api } from "../../src/lib/api";

test("le fil utilise la session et toutes les pages fournies par l'API", async (t) => {
  const previous = process.env.NEXT_PUBLIC_COMMUNITY_ID;
  process.env.NEXT_PUBLIC_COMMUNITY_ID = "test-community";
  t.after(() => {
    mock.restoreAll();
    if (previous === undefined) delete process.env.NEXT_PUBLIC_COMMUNITY_ID;
    else process.env.NEXT_PUBLIC_COMMUNITY_ID = previous;
  });

  const paths: string[] = [];
  mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    const path = String(input);
    paths.push(path);
    const secondPage = path.includes("cursor=post-1");
    const post = {
      id: secondPage ? "post-2" : "post-1",
      authorId: "user-a", categoryId: "general", title: "Test", content: "Contenu",
      attachmentKey: null, attachmentName: null, attachmentType: null, attachmentSize: null, createdAt: "2026-01-01T00:00:00.000Z", pinned: false,
      likes: [{ userId: "user-b" }], _count: { comments: 1 }, comments: [{ author: { id: "user-a" } }],
    };
    return Response.json({ items: [post], nextCursor: secondPage ? null : "post-1" });
  });
  const posts = await api.getPosts("user-b");
  assert.equal(posts.length, 2);
  assert.equal(posts[0].liked, true);
  assert.equal(posts[0].lastCommenterId, "user-a");
  assert.ok(paths.some((path) => path.includes("cursor=post-1")));
});

test("publier et aimer utilisent les réponses des mutations sans lecture supplémentaire", async (t) => {
  const previous = process.env.NEXT_PUBLIC_COMMUNITY_ID;
  process.env.NEXT_PUBLIC_COMMUNITY_ID = "test-community";
  t.after(() => {
    mock.restoreAll();
    if (previous === undefined) delete process.env.NEXT_PUBLIC_COMMUNITY_ID;
    else process.env.NEXT_PUBLIC_COMMUNITY_ID = previous;
  });

  const methods: string[] = [];
  mock.method(globalThis, "fetch", async (_input: string | URL | Request, init?: RequestInit) => {
    methods.push(init?.method ?? "GET");
    if (methods.length === 2) return Response.json({ likes: 1, liked: true });
    return Response.json({
      id: "p1", authorId: "u1", categoryId: "c1", title: "Test", content: "Contenu",
      attachmentKey: null, attachmentName: null, attachmentType: null, attachmentSize: null, createdAt: "2026-01-01", pinned: false, likes: [],
    });
  });
  const post = await api.createPost({ title: "Test", content: "Contenu", categoryId: "c1" }, "u1");
  assert.equal(post.commentCount, 0);
  assert.equal(post.liked, false);
  assert.deepEqual(await api.toggleLike(post.id), { likes: 1, liked: true });
  assert.deepEqual(methods, ["POST", "POST"]);
});

test("les lectures et mutations ciblent l'espace sélectionné dans l'onglet", async (t) => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  let selected = "space-one";
  Object.defineProperty(globalThis, "window", { value: {}, configurable: true });
  Object.defineProperty(globalThis, "sessionStorage", { value: { getItem: () => selected }, configurable: true });
  t.after(() => {
    mock.restoreAll();
    if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
    else Reflect.deleteProperty(globalThis, "window");
    if (previousStorage) Object.defineProperty(globalThis, "sessionStorage", previousStorage);
    else Reflect.deleteProperty(globalThis, "sessionStorage");
  });

  const paths: string[] = [];
  mock.method(globalThis, "fetch", async (input: string | URL | Request) => {
    paths.push(String(input));
    return Response.json([]);
  });
  await api.getCurrentUser();
  await api.getNotifications();
  selected = "space-two";
  await api.getReports();
  await api.search("texte");
  assert.deepEqual(paths, [
    "/api/profile?communityId=space-one",
    "/api/notifications?communityId=space-one",
    "/api/admin/communities/space-two/reports",
    "/api/communities/space-two/search?q=texte",
  ]);
});

test("les invitations ciblent la communauté sélectionnée et les réponses le compte invité", async (t) => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  Object.defineProperty(globalThis, "window", { value: {}, configurable: true });
  Object.defineProperty(globalThis, "sessionStorage", { value: { getItem: () => "espace-2" }, configurable: true });
  t.after(() => {
    mock.restoreAll();
    if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
    else Reflect.deleteProperty(globalThis, "window");
    if (previousStorage) Object.defineProperty(globalThis, "sessionStorage", previousStorage);
    else Reflect.deleteProperty(globalThis, "sessionStorage");
  });
  const calls: { path: string; method: string; body: string | null }[] = [];
  mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ path: String(input), method: init?.method ?? "GET", body: typeof init?.body === "string" ? init.body : null });
    if (init?.method === "PATCH") return new Response(null, { status: 204 });
    return Response.json([]);
  });
  await api.searchInvitees("Aïcha Diallo");
  await api.inviteMember("user-1", "ADMIN");
  await api.getInvitations();
  await api.respondToInvitation("invitation-1", "accept");
  assert.deepEqual(calls, [
    { path: "/api/admin/communities/espace-2/invitees?q=A%C3%AFcha+Diallo", method: "GET", body: null },
    { path: "/api/admin/communities/espace-2/invitations", method: "POST", body: JSON.stringify({ userId: "user-1", role: "ADMIN" }) },
    { path: "/api/invitations", method: "GET", body: null },
    { path: "/api/invitations/invitation-1", method: "PATCH", body: JSON.stringify({ action: "accept" }) },
  ]);
});

test("les erreurs serveur sont explicites et seule une réponse 401 signale une session expirée", async (t) => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const window = new EventTarget();
  Object.defineProperty(globalThis, "window", { value: window, configurable: true });
  t.after(() => {
    if (previousWindow) Object.defineProperty(globalThis, "window", previousWindow);
    else Reflect.deleteProperty(globalThis, "window");
  });
  let unauthorized = 0;
  window.addEventListener("santu:unauthorized", () => { unauthorized++; });
  const responses = [
    Response.json({ error: "Accès refusé" }, { status: 403 }),
    new Response("non JSON", { status: 500 }),
    Response.json({ error: "Session expirée" }, { status: 401 }),
  ];
  t.mock.method(globalThis, "fetch", async () => {
    const response = responses.shift();
    assert.ok(response);
    return response;
  });
  await assert.rejects(api.getCommunities(), { message: "Accès refusé" });
  await assert.rejects(api.getCommunities(), { message: "Erreur serveur (500)." });
  assert.equal(unauthorized, 0);
  await assert.rejects(api.getCommunities(), { message: "Session expirée" });
  assert.equal(unauthorized, 1);
});

test("les commentaires transmettent leur clé de reprise et les identifiants sont encodés", async (t) => {
  const calls: { path: string; init?: RequestInit }[] = [];
  t.mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ path: String(input), init });
    if (init?.method === "DELETE") return new Response(null, { status: 204 });
    return Response.json({
      id: "c1", postId: "p/1", authorId: "u", content: "Bonjour",
      parentId: "c/0", createdAt: "2026-01-01", likes: [{ userId: "u" }, { userId: "v" }],
    });
  });
  const comment = await api.createComment("p/1", "Bonjour", "c/0", "cle-de-reprise");
  assert.equal(comment.likes, 2);
  assert.equal(calls[0].path, "/api/posts/p%2F1/comments");
  assert.equal(calls[0].init?.body, JSON.stringify({ content: "Bonjour", parentId: "c/0" }));
  assert.deepEqual(calls[0].init?.headers, { "Content-Type": "application/json", "Idempotency-Key": "cle-de-reprise" });
  assert.equal(await api.deleteComment("c/1"), undefined);
  assert.equal(calls[1].path, "/api/comments/c%2F1");
  assert.equal(calls[1].init?.method, "DELETE");
});

test("l'absence de communauté configurée est signalée avant tout appel réseau", async (t) => {
  const previous = process.env.NEXT_PUBLIC_COMMUNITY_ID;
  delete process.env.NEXT_PUBLIC_COMMUNITY_ID;
  t.after(() => {
    if (previous !== undefined) process.env.NEXT_PUBLIC_COMMUNITY_ID = previous;
  });
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("Appel réseau inattendu");
  });
  await assert.rejects(api.getCommunity(), { message: "NEXT_PUBLIC_COMMUNITY_ID n'est pas configuré." });
  assert.equal(fetch.mock.callCount(), 0);
});
