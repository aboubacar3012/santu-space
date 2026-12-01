import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { after, test } from "node:test";
import { prisma } from "../../src/lib/prisma";
import { auth } from "../../src/lib/auth";
import { GET as getCommunity } from "../../src/app/api/communities/[communityId]/route";
import { POST as createPost } from "../../src/app/api/communities/[communityId]/posts/route";
import { DELETE as deletePost, GET as getPost, PATCH as updatePost } from "../../src/app/api/posts/[postId]/route";
import { POST as createComment } from "../../src/app/api/posts/[postId]/comments/route";
import { POST as likePost } from "../../src/app/api/posts/[postId]/likes/route";
import { POST as likeComment } from "../../src/app/api/comments/[commentId]/likes/route";
import { PATCH as updateProfile } from "../../src/app/api/profile/route";
import { GET as getReports } from "../../src/app/api/admin/communities/[communityId]/reports/route";
import { fr } from "../../src/i18n/fr";

const communityId = process.env.SANTU_COMMUNITY_ID;
const origin = process.env.BETTER_AUTH_URL;
if (!communityId || !origin) throw new Error("La communauté et l'URL de test doivent être configurées.");
const communityParams = { params: Promise.resolve({ communityId }) };

after(async () => { await prisma.$disconnect(); });

test("l'initialisation crée un administrateur sans stocker son mot de passe en clair", async () => {
  const email = `admin-test-${randomUUID()}@example.invalid`;
  const password = randomBytes(32).toString("base64url");
  try {
    await promisify(execFile)(process.execPath, ["--import", "tsx", "scripts/create-admin.ts", email], {
      env: { ...process.env, SANTU_BOOTSTRAP_PASSWORD: password },
    });
    const user = await prisma.user.findUniqueOrThrow({ where: { email }, include: { accounts: true, memberships: true, sessions: true } });
    assert.equal(user.memberships.find((membership) => membership.communityId === communityId)?.role, "ADMIN");
    assert.equal(user.accounts.length, 1);
    assert.notEqual(user.accounts[0].password, password);
    assert.equal(user.sessions.length, 0);
  } finally {
    await prisma.user.deleteMany({ where: { email } });
  }
});

test("connexion obligatoire, inscription, droits et expiration glissante", async () => {
  const anonymous = await getCommunity(new Request(`${origin}/api/communities/${communityId}`), communityParams);
  assert.equal(anonymous.status, 401);
  const anonymousPost = await getPost(new Request(`${origin}/api/posts/inexistant`), { params: Promise.resolve({ postId: "inexistant" }) });
  assert.equal(anonymousPost.status, 401);

  const email = `test-${randomUUID()}@example.invalid`;
  const password = randomBytes(32).toString("base64url");
  const secondEmail = `second-${randomUUID()}@example.invalid`;
  const renamedEmail = `updated-${randomUUID()}@example.invalid`;
  let userId: string | undefined;
  let postId: string | undefined;
  let secondUserId: string | undefined;
  let thirdUserId: string | undefined;
  let foreignCommunityId: string | undefined;
  try {
    const signup = await auth.handler(new Request(`${origin}/api/auth/sign-up/email`, {
      method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ email, password, name: "Test Santu", firstName: "Test", lastName: "Santu" }),
    }));
    assert.equal(signup.status, 200, await signup.clone().text());
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    userId = user.id;
    const membership = await prisma.membership.findUnique({ where: { userId_communityId: { userId, communityId } } });
    assert.equal(membership?.role, "MEMBER");

    const cookie = signup.headers.getSetCookie().find((item) => item.includes("session_token="))?.split(";")[0];
    assert.ok(cookie);
    const headers = { cookie, origin, "content-type": "application/json" };
    const secondSignup = await auth.handler(new Request(`${origin}/api/auth/sign-up/email`, {
      method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ email: secondEmail, password, name: "Autre Membre", firstName: "Autre", lastName: "Membre" }),
    }));
    assert.equal(secondSignup.status, 200, await secondSignup.clone().text());
    const secondUser = await prisma.user.findUniqueOrThrow({ where: { email: secondEmail } });
    secondUserId = secondUser.id;
    const secondCookie = secondSignup.headers.getSetCookie().find((item) => item.includes("session_token="))?.split(";")[0];
    assert.ok(secondCookie);
    const secondHeaders = { ...headers, cookie: secondCookie };
    const third = await prisma.user.create({ data: {
      email: `THIRD-${randomUUID()}@EXAMPLE.INVALID`, firstName: "Troisième", lastName: "Membre",
    } });
    thirdUserId = third.id;
    const profileBody = { firstName: "Test", lastName: "Santu", showEmail: false, showPhone: false };
    for (const conflictingEmail of [secondEmail.toUpperCase(), third.email.toLowerCase()]) {
      const conflict = await updateProfile(new Request(`${origin}/api/profile`, {
        method: "PATCH", headers, body: JSON.stringify({ ...profileBody, email: conflictingEmail }),
      }));
      assert.equal(conflict.status, 409);
    }
    const profile = await updateProfile(new Request(`${origin}/api/profile`, {
      method: "PATCH", headers, body: JSON.stringify({ ...profileBody, email: renamedEmail.toUpperCase() }),
    }));
    assert.equal(profile.status, 200);
    assert.equal((await profile.json()).email, renamedEmail);
    const invalidLogin = await auth.handler(new Request(`${origin}/api/auth/sign-in/email`, {
      method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ email: renamedEmail, password: `${password}incorrect` }),
    }));
    assert.equal(invalidLogin.status, 401);
    const login = await auth.handler(new Request(`${origin}/api/auth/sign-in/email`, {
      method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ email: renamedEmail.toUpperCase(), password }),
    }));
    assert.equal(login.status, 200);
    const loginCookie = login.headers.getSetCookie().find((item) => item.includes("session_token="))?.split(";")[0];
    assert.ok(loginCookie);
    const logout = await auth.handler(new Request(`${origin}/api/auth/sign-out`, {
      method: "POST", headers: { origin, cookie: loginCookie },
    }));
    assert.equal(logout.status, 200);
    const loggedOut = await getCommunity(new Request(`${origin}/api/communities/${communityId}`, { headers: { cookie: loginCookie } }), communityParams);
    assert.equal(loggedOut.status, 401);
    const community = await getCommunity(new Request(`${origin}/api/communities/${communityId}`, { headers }), communityParams);
    assert.equal(community.status, 200);
    const reports = await getReports(new Request(`${origin}/api/admin/communities/${communityId}/reports`, { headers }), communityParams);
    assert.equal(reports.status, 403);

    const forbiddenOrigin = await createPost(new Request(`${origin}/api/communities/${communityId}/posts`, {
      method: "POST", headers: { ...headers, origin: "https://example.invalid" },
      body: "{}",
    }), communityParams);
    assert.equal(forbiddenOrigin.status, 403);

    const category = await prisma.category.findFirstOrThrow({ where: { communityId } });
    const created = await createPost(new Request(`${origin}/api/communities/${communityId}/posts`, {
      method: "POST", headers,
      body: JSON.stringify({ title: "Test temporaire", content: "Contenu de test", categoryId: category.id }),
    }), communityParams);
    assert.equal(created.status, 201);
    postId = (await created.json()).id;
    assert.ok(postId);
    const postParams = { params: Promise.resolve({ postId }) };
    const foreignCommunity = await prisma.community.create({ data: {
      name: "Communauté temporaire", shortName: "Test", description: "Test", city: "Test",
      categories: { create: { name: "Catégorie étrangère", color: "lagon", order: 0 } },
    }, include: { categories: true } });
    foreignCommunityId = foreignCommunity.id;
    for (const [categoryId, status] of [[category.id, 200], [foreignCommunity.categories[0].id, 422], [randomUUID(), 422]] as const) {
      const result = await updatePost(new Request(`${origin}/api/posts/${postId}`, {
        method: "PATCH", headers, body: JSON.stringify({ categoryId }),
      }), postParams);
      assert.equal(result.status, status);
    }
    assert.equal((await prisma.post.findUniqueOrThrow({ where: { id: postId } })).categoryId, category.id);
    const comment = await createComment(new Request(`${origin}/api/posts/${postId}/comments`, {
      method: "POST", headers, body: JSON.stringify({ content: "Commentaire temporaire", parentId: null }),
    }), postParams);
    assert.equal(comment.status, 201);
    const ownCommentId = (await comment.json()).id as string;
    assert.equal(await prisma.notification.count({ where: { postId } }), 0);

    const commentBySecond = await createComment(new Request(`${origin}/api/posts/${postId}/comments`, {
      method: "POST", headers: secondHeaders, body: JSON.stringify({ content: "Commentaire du second membre", parentId: null }),
    }), postParams);
    assert.equal(commentBySecond.status, 201);
    const secondCommentId = (await commentBySecond.json()).id as string;
    const reply = await createComment(new Request(`${origin}/api/posts/${postId}/comments`, {
      method: "POST", headers: secondHeaders, body: JSON.stringify({ content: "Réponse", parentId: ownCommentId }),
    }), postParams);
    assert.equal(reply.status, 201);
    const ownReply = await createComment(new Request(`${origin}/api/posts/${postId}/comments`, {
      method: "POST", headers, body: JSON.stringify({ content: "Réponse au second membre", parentId: secondCommentId }),
    }), postParams);
    assert.equal(ownReply.status, 201);
    const thirdComment = await prisma.comment.create({ data: {
      postId, authorId: third.id, content: "Commentaire du troisième membre",
    } });
    const thirdReply = await createComment(new Request(`${origin}/api/posts/${postId}/comments`, {
      method: "POST", headers: secondHeaders, body: JSON.stringify({ content: "Réponse au troisième membre", parentId: thirdComment.id }),
    }), postParams);
    assert.equal(thirdReply.status, 201);
    for (const [requestHeaders, expected] of [[headers, true], [secondHeaders, true], [secondHeaders, false]] as const) {
      const result = await likePost(new Request(`${origin}/api/posts/${postId}/likes`, { method: "POST", headers: requestHeaders }), postParams);
      assert.equal(result.status, 200);
      assert.equal((await result.json()).liked, expected);
    }
    const commentParams = { params: Promise.resolve({ commentId: thirdComment.id }) };
    for (const expected of [true, false]) {
      const result = await likeComment(new Request(`${origin}/api/comments/${thirdComment.id}/likes`, {
        method: "POST", headers: secondHeaders,
      }), commentParams);
      assert.equal(result.status, 200);
      assert.equal((await result.json()).liked, expected);
    }
    const ownLike = await likeComment(new Request(`${origin}/api/comments/${ownCommentId}/likes`, { method: "POST", headers }), {
      params: Promise.resolve({ commentId: ownCommentId }),
    });
    assert.equal(ownLike.status, 200);
    const notifications = await prisma.notification.findMany({ where: { postId } });
    assert.equal(notifications.length, 7);
    const count = (recipientId: string, message: string) => notifications.filter((item) => item.recipientId === recipientId && item.message === message).length;
    assert.equal(count(userId, fr.notifications.commentedPost), 2);
    assert.equal(count(userId, fr.notifications.repliedComment), 1);
    assert.equal(count(secondUser.id, fr.notifications.repliedComment), 1);
    assert.equal(count(third.id, fr.notifications.repliedComment), 1);
    assert.equal(count(userId, fr.notifications.likedPost), 1);
    assert.equal(count(third.id, fr.notifications.likedComment), 1);

    const currentSession = await prisma.session.findFirstOrThrow({ where: { userId } });
    await prisma.session.update({ where: { id: currentSession.id }, data: { expiresAt: new Date(Date.now() + 60_000) } });
    const refreshed = await auth.handler(new Request(`${origin}/api/auth/get-session`, { headers: { cookie, origin } }));
    assert.equal(refreshed.status, 200);
    const renewed = await prisma.session.findUniqueOrThrow({ where: { id: currentSession.id } });
    assert.ok(renewed.expiresAt.getTime() >= Date.now() + 24 * 60 * 60 * 1000 - 10_000);
    assert.ok(renewed.expiresAt.getTime() <= Date.now() + 24 * 60 * 60 * 1000 + 5_000);
    assert.ok(refreshed.headers.getSetCookie().some((item) => item.includes("session_token=")));

    await prisma.user.update({ where: { id: userId }, data: { isActive: false } });
    const disabled = await getCommunity(new Request(`${origin}/api/communities/${communityId}`, { headers }), communityParams);
    assert.equal(disabled.status, 401);
    await prisma.user.update({ where: { id: userId }, data: { isActive: true } });

    const removed = await deletePost(new Request(`${origin}/api/posts/${postId}`, { method: "DELETE", headers }), postParams);
    assert.equal(removed.status, 204);
    postId = undefined;

    await prisma.session.update({ where: { id: currentSession.id }, data: { expiresAt: new Date(Date.now() - 1_000) } });
    const expired = await getCommunity(new Request(`${origin}/api/communities/${communityId}`, { headers }), communityParams);
    assert.equal(expired.status, 401);
  } finally {
    if (postId && userId) await prisma.post.deleteMany({ where: { id: postId, authorId: userId } });
    if (foreignCommunityId) await prisma.community.deleteMany({ where: { id: foreignCommunityId } });
    await prisma.user.deleteMany({ where: { id: { in: [userId, secondUserId, thirdUserId].filter((id): id is string => Boolean(id)) } } });
    await prisma.user.deleteMany({ where: { email: { in: [email, renamedEmail, secondEmail] } } });
  }
});

test("une inscription échouée ne laisse aucun compte ou session", async () => {
  const email = `rollback-${randomUUID()}@example.invalid`;
  const password = randomBytes(32).toString("base64url");
  const previous = process.env.SANTU_COMMUNITY_ID;
  process.env.SANTU_COMMUNITY_ID = randomUUID();
  try {
    const response = await auth.handler(new Request(`${origin}/api/auth/sign-up/email`, {
      method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ email, password, name: "Test Échec", firstName: "Test", lastName: "Échec" }),
    }));
    assert.notEqual(response.status, 200);
    assert.equal(await prisma.user.findUnique({ where: { email } }), null);
    assert.equal(await prisma.account.count({ where: { accountId: email } }), 0);
    assert.equal(response.headers.getSetCookie().some((item) => item.includes("session_token=")), false);
  } finally {
    if (previous === undefined) delete process.env.SANTU_COMMUNITY_ID;
    else process.env.SANTU_COMMUNITY_ID = previous;
    await prisma.user.deleteMany({ where: { email } });
  }
});
