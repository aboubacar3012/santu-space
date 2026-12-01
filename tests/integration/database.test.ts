import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { after, test } from "node:test";
import { prisma } from "../../src/lib/prisma";
import { auth } from "../../src/lib/auth";
import { GET as getCommunity } from "../../src/app/api/communities/[communityId]/route";
import { POST as createPost } from "../../src/app/api/communities/[communityId]/posts/route";
import { DELETE as deletePost, GET as getPost } from "../../src/app/api/posts/[postId]/route";
import { POST as createComment } from "../../src/app/api/posts/[postId]/comments/route";
import { GET as getReports } from "../../src/app/api/admin/communities/[communityId]/reports/route";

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
  let userId: string | undefined;
  let postId: string | undefined;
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
    const invalidLogin = await auth.handler(new Request(`${origin}/api/auth/sign-in/email`, {
      method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ email, password: `${password}incorrect` }),
    }));
    assert.equal(invalidLogin.status, 401);
    const login = await auth.handler(new Request(`${origin}/api/auth/sign-in/email`, {
      method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ email, password }),
    }));
    assert.equal(login.status, 200);
    const secondCookie = login.headers.getSetCookie().find((item) => item.includes("session_token="))?.split(";")[0];
    assert.ok(secondCookie);
    const logout = await auth.handler(new Request(`${origin}/api/auth/sign-out`, {
      method: "POST", headers: { origin, cookie: secondCookie },
    }));
    assert.equal(logout.status, 200);
    const loggedOut = await getCommunity(new Request(`${origin}/api/communities/${communityId}`, { headers: { cookie: secondCookie } }), communityParams);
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
    const comment = await createComment(new Request(`${origin}/api/posts/${postId}/comments`, {
      method: "POST", headers, body: JSON.stringify({ content: "Commentaire temporaire", parentId: null }),
    }), postParams);
    assert.equal(comment.status, 201);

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
    const temporaryUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (postId && temporaryUser) await prisma.post.deleteMany({ where: { id: postId, authorId: temporaryUser.id } });
    if (temporaryUser) await prisma.user.deleteMany({ where: { id: temporaryUser.id, email } });
  }
});
