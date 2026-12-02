import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { after, test } from "node:test";
import { prisma } from "../../src/lib/prisma";
import { auth } from "../../src/lib/auth";
import { GET as getCommunity } from "../../src/app/api/communities/[communityId]/route";
import { GET as getCommunities } from "../../src/app/api/communities/route";
import { GET as searchCommunity } from "../../src/app/api/communities/[communityId]/search/route";
import { PUT as saveCategories } from "../../src/app/api/communities/[communityId]/categories/route";
import { POST as createPost } from "../../src/app/api/communities/[communityId]/posts/route";
import { DELETE as deletePost, GET as getPost, PATCH as updatePost } from "../../src/app/api/posts/[postId]/route";
import { POST as createComment } from "../../src/app/api/posts/[postId]/comments/route";
import { POST as likePost } from "../../src/app/api/posts/[postId]/likes/route";
import { POST as likeComment } from "../../src/app/api/comments/[commentId]/likes/route";
import { GET as getProfile, PATCH as updateProfile } from "../../src/app/api/profile/route";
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
    assert.equal(user.memberships.find((membership) => membership.communityId === communityId)?.approved, true);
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
    assert.equal(membership?.approved, false);
    assert.equal((await getCommunity(new Request(`${origin}/api/communities/${communityId}`, { headers }), communityParams)).status, 403);
    assert.deepEqual(await (await getCommunities(new Request(`${origin}/api/communities`, { headers }))).json(), []);
    await prisma.membership.update({ where: { userId_communityId: { userId, communityId } }, data: { approved: true } });
    const secondSignup = await auth.handler(new Request(`${origin}/api/auth/sign-up/email`, {
      method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ email: secondEmail, password, name: "Autre Membre", firstName: "Autre", lastName: "Membre" }),
    }));
    assert.equal(secondSignup.status, 200, await secondSignup.clone().text());
    const secondUser = await prisma.user.findUniqueOrThrow({ where: { email: secondEmail } });
    secondUserId = secondUser.id;
    await prisma.membership.update({ where: { userId_communityId: { userId: secondUserId, communityId } }, data: { approved: true } });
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
    await prisma.membership.create({ data: { userId, communityId: foreignCommunity.id, role: "ADMIN" } });
    const foreignParams = { params: Promise.resolve({ communityId: foreignCommunity.id }) };
    const allSpaces = await getCommunities(new Request(`${origin}/api/communities`, { headers }));
    assert.equal(allSpaces.status, 200);
    assert.ok((await allSpaces.json()).some((space: { id: string }) => space.id === foreignCommunity.id));
    const foreignProfile = await getProfile(new Request(`${origin}/api/profile?communityId=${foreignCommunity.id}`, { headers }));
    assert.equal((await foreignProfile.json()).role, "admin");
    const forbiddenProfile = await getProfile(new Request(`${origin}/api/profile?communityId=${foreignCommunity.id}`, { headers: secondHeaders }));
    assert.equal(forbiddenProfile.status, 403);
    const forbiddenSearch = await searchCommunity(new Request(`${origin}/api/communities/${foreignCommunity.id}/search?q=test`, { headers: secondHeaders }), foreignParams);
    assert.equal(forbiddenSearch.status, 403);
    await prisma.membership.createMany({ data: [
      { userId: secondUser.id, communityId: foreignCommunity.id },
      { userId: third.id, communityId: foreignCommunity.id },
    ] });
    const destination = await prisma.category.create({ data: { communityId: foreignCommunity.id, name: "Destination", color: "green", order: 1 } });
    const searchable = await prisma.post.create({ data: {
      communityId: foreignCommunity.id, authorId: userId, categoryId: foreignCommunity.categories[0].id,
      title: "RechercheUnique", content: "Contenu",
    } });
    await prisma.comment.create({ data: { postId: searchable.id, authorId: third.id, content: "RechercheUnique dans le commentaire" } });
    const search = await searchCommunity(new Request(`${origin}/api/communities/${foreignCommunity.id}/search?q=RechercheUnique`, { headers }), foreignParams);
    assert.equal(search.status, 200);
    const searchResults = await search.json();
    assert.deepEqual(searchResults.posts.map((item: { id: string }) => item.id), [searchable.id]);
    assert.equal(searchResults.comments.length, 1);
    const memberSearch = await searchCommunity(new Request(`${origin}/api/communities/${foreignCommunity.id}/search?q=Troisi%C3%A8me`, { headers }), foreignParams);
    assert.equal((await memberSearch.json()).members[0].id, third.id);
    const otherSearch = await searchCommunity(new Request(`${origin}/api/communities/${communityId}/search?q=RechercheUnique`, { headers }), communityParams);
    assert.equal((await otherSearch.json()).posts.length, 0);

    const key = randomUUID();
    const postBody = { title: "Reprise temporaire", content: "Test", categoryId: destination.id };
    const sendPost = (body = postBody) => createPost(new Request(`${origin}/api/communities/${foreignCommunity.id}/posts`, {
      method: "POST", headers: { ...headers, "Idempotency-Key": key }, body: JSON.stringify(body),
    }), foreignParams);
    const [firstAttempt, repeatedAttempt] = await Promise.all([sendPost(), sendPost()]);
    assert.equal(firstAttempt.status, 201, await firstAttempt.clone().text());
    assert.equal(repeatedAttempt.status, 201, await repeatedAttempt.clone().text());
    const retryPostId = (await firstAttempt.json()).id as string;
    assert.equal(retryPostId, key);
    assert.equal((await repeatedAttempt.json()).id, retryPostId);
    assert.equal((await sendPost({ ...postBody, title: "Autre contenu" })).status, 409);

    const commentKey = randomUUID();
    const retryPostParams = { params: Promise.resolve({ postId: retryPostId }) };
    const sendComment = (content = "Réponse idempotente") => createComment(new Request(`${origin}/api/posts/${retryPostId}/comments`, {
      method: "POST", headers: { ...secondHeaders, "Idempotency-Key": commentKey },
      body: JSON.stringify({ content, parentId: null }),
    }), retryPostParams);
    const [firstComment, repeatedComment] = await Promise.all([sendComment(), sendComment()]);
    assert.equal(firstComment.status, 201, await firstComment.clone().text());
    assert.equal(repeatedComment.status, 201, await repeatedComment.clone().text());
    assert.equal((await firstComment.json()).id, commentKey);
    assert.equal((await repeatedComment.json()).id, commentKey);
    assert.equal(await prisma.notification.count({ where: { postId: retryPostId } }), 1);
    assert.equal((await sendComment("Autre réponse")).status, 409);
    await prisma.post.delete({ where: { id: retryPostId } });
    assert.equal((await sendPost()).status, 410);

    const categoryPayload = [{ id: destination.id, name: destination.name, color: destination.color }];
    const save = (replacements: { fromId: string; toId: string }[]) => saveCategories(new Request(`${origin}/api/communities/${foreignCommunity.id}/categories`, {
      method: "PUT", headers, body: JSON.stringify({ categories: categoryPayload, replacements, deletedIds: [foreignCommunity.categories[0].id] }),
    }), foreignParams);
    const stale = await saveCategories(new Request(`${origin}/api/communities/${foreignCommunity.id}/categories`, {
      method: "PUT", headers, body: JSON.stringify({ categories: categoryPayload }),
    }), foreignParams);
    assert.equal(stale.status, 409);
    assert.equal((await save([])).status, 409);
    assert.equal((await save([{ fromId: foreignCommunity.categories[0].id, toId: category.id }])).status, 422);
    assert.equal((await prisma.post.findUniqueOrThrow({ where: { id: searchable.id } })).categoryId, foreignCommunity.categories[0].id);
    assert.equal((await save([{ fromId: foreignCommunity.categories[0].id, toId: destination.id }])).status, 200);
    assert.equal((await prisma.post.findUniqueOrThrow({ where: { id: searchable.id } })).categoryId, destination.id);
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
    await prisma.session.updateMany({ where: { userId }, data: { updatedAt: new Date(Date.now() - 6 * 60_000) } });
    const inactiveStats = await (await getCommunity(new Request(`${origin}/api/communities/${communityId}`, { headers }), communityParams)).json();
    assert.equal(inactiveStats.members.find((member: { id: string }) => member.id === userId).online, false);
    await prisma.session.update({ where: { id: currentSession.id }, data: { updatedAt: new Date() } });
    const activeStats = await (await getCommunity(new Request(`${origin}/api/communities/${communityId}`, { headers }), communityParams)).json();
    assert.equal(activeStats.members.find((member: { id: string }) => member.id === userId).online, true);
    assert.equal(activeStats.adminCount, activeStats.members.filter((member: { role: string }) => member.role === "admin").length);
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
    if (foreignCommunityId) {
      await prisma.post.deleteMany({ where: { communityId: foreignCommunityId } });
      await prisma.community.deleteMany({ where: { id: foreignCommunityId } });
    }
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
