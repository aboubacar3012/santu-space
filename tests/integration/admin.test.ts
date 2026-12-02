import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { prisma } from "../../src/lib/prisma";
import { auth } from "../../src/lib/auth";
import { GET as getCommunity } from "../../src/app/api/communities/[communityId]/route";
import { GET as getCommunities } from "../../src/app/api/communities/route";
import { GET as getMembers } from "../../src/app/api/admin/communities/[communityId]/members/route";
import { DELETE as removeMember, PATCH as updateMember } from "../../src/app/api/admin/communities/[communityId]/members/[userId]/route";
import { GET as getContent } from "../../src/app/api/admin/communities/[communityId]/content/route";
import { DELETE as deletePost } from "../../src/app/api/posts/[postId]/route";
import { DELETE as deleteComment } from "../../src/app/api/comments/[commentId]/route";
import { POST as reportPost } from "../../src/app/api/posts/[postId]/reports/route";
import { POST as reportComment } from "../../src/app/api/comments/[commentId]/reports/route";
import { PATCH as reviewReport } from "../../src/app/api/admin/reports/[reportId]/route";
import { GET as getComments } from "../../src/app/api/posts/[postId]/comments/route";
import { GET as getPost } from "../../src/app/api/posts/[postId]/route";
import { GET as searchInvitees } from "../../src/app/api/admin/communities/[communityId]/invitees/route";
import { POST as inviteMember } from "../../src/app/api/admin/communities/[communityId]/invitations/route";
import { GET as listInvitations } from "../../src/app/api/invitations/route";
import { PATCH as respondToInvitation } from "../../src/app/api/invitations/[invitationId]/route";
import { GET as getProfile } from "../../src/app/api/profile/route";

const communityId = process.env.SANTU_COMMUNITY_ID;
const origin = process.env.BETTER_AUTH_URL;
if (!communityId || !origin) throw new Error("La communauté et l'URL de test doivent être configurées.");
const communityParams = { params: Promise.resolve({ communityId }) };

after(async () => { await prisma.$disconnect(); });

test("les administrateurs valident, gèrent et retirent les membres et modèrent les contenus", async () => {
  const ids: string[] = [];
  const postIds: string[] = [];
  let foreignId: string | undefined;

  async function signup() {
    const email = `admin-test-${randomUUID()}@example.invalid`;
    const response = await auth.handler(new Request(`${origin}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { origin: origin!, "content-type": "application/json" },
      body: JSON.stringify({ email, password: randomBytes(32).toString("base64url"), name: "Test Membre", firstName: "Test", lastName: "Membre" }),
    }));
    assert.equal(response.status, 200, await response.clone().text());
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    ids.push(user.id);
    const cookie = response.headers.getSetCookie().find((item) => item.includes("session_token="))?.split(";")[0];
    assert.ok(cookie);
    return { id: user.id, headers: { cookie, origin: origin!, "content-type": "application/json" } };
  }

  try {
    const admin = await signup();
    const secondAdmin = await signup();
    const member = await signup();
    const pending = await signup();
    await prisma.membership.updateMany({
      where: { communityId, userId: { in: [admin.id, secondAdmin.id] } },
      data: { approved: true, role: "ADMIN" },
    });
    await prisma.membership.update({
      where: { userId_communityId: { userId: member.id, communityId } }, data: { approved: true },
    });
    await prisma.membership.update({
      where: { userId_communityId: { userId: pending.id, communityId } }, data: { approved: false },
    });
    const memberParams = (userId: string) => ({ params: Promise.resolve({ communityId, userId }) });
    const patch = (actor: typeof admin, target: string, body: object) => updateMember(
      new Request(`${origin}/api/admin/communities/${communityId}/members/${target}`, {
        method: "PATCH", headers: actor.headers, body: JSON.stringify(body),
      }), memberParams(target),
    );
    const remove = (actor: typeof admin, target: string) => removeMember(
      new Request(`${origin}/api/admin/communities/${communityId}/members/${target}`, {
        method: "DELETE", headers: actor.headers,
      }), memberParams(target),
    );
    const content = (actor: typeof admin, type: string, page = 1) => getContent(
      new Request(`${origin}/api/admin/communities/${communityId}/content?type=${type}&page=${page}`, { headers: actor.headers }), communityParams,
    );

    assert.deepEqual(await (await getCommunities(new Request(`${origin}/api/communities`, { headers: pending.headers }))).json(), []);
    assert.equal((await getCommunity(new Request(`${origin}/api/communities/${communityId}`, { headers: pending.headers }), communityParams)).status, 403);
    const visibleCommunity = await (await getCommunity(new Request(`${origin}/api/communities/${communityId}`, { headers: member.headers }), communityParams)).json();
    assert.equal(visibleCommunity.members.some((item: { id: string }) => item.id === pending.id), false);
    assert.equal((await getMembers(new Request(`${origin}/api/admin/communities/${communityId}/members`, { headers: member.headers }), communityParams)).status, 403);
    assert.equal((await content(member, "posts")).status, 403);
    assert.equal((await patch(member, pending.id, { action: "approve" })).status, 403);
    assert.equal((await remove(member, pending.id)).status, 403);
    const listed = await (await getMembers(new Request(`${origin}/api/admin/communities/${communityId}/members`, { headers: admin.headers }), communityParams)).json();
    assert.ok(listed.items.some((item: { userId: string; approved: boolean }) => item.userId === pending.id && !item.approved));
    assert.equal((await patch(admin, pending.id, { action: "role", role: "ADMIN" })).status, 409);
    assert.equal((await patch(admin, pending.id, { action: "approve" })).status, 204);
    assert.equal((await getCommunity(new Request(`${origin}/api/communities/${communityId}`, { headers: pending.headers }), communityParams)).status, 200);
    assert.equal((await patch(admin, pending.id, { action: "role", role: "MODERATOR" })).status, 204);
    assert.equal((await content(pending, "posts")).status, 403);
    assert.equal((await remove(admin, admin.id)).status, 403);

    const category = await prisma.category.findFirstOrThrow({ where: { communityId } });
    const post = await prisma.post.create({ data: { communityId, categoryId: category.id, authorId: secondAdmin.id, title: "Test administration", content: "Contenu" } });
    postIds.push(post.id);
    const parent = await prisma.comment.create({ data: { postId: post.id, authorId: secondAdmin.id, content: "Commentaire" } });
    const reply = await prisma.comment.create({ data: { postId: post.id, authorId: member.id, parentId: parent.id, content: "Réponse" } });
    const postParams = { params: Promise.resolve({ postId: post.id }) };
    const commentParams = { params: Promise.resolve({ commentId: parent.id }) };
    const deletePostAs = (actor: typeof admin) => deletePost(new Request(`${origin}/api/posts/${post.id}`, { method: "DELETE", headers: actor.headers }), postParams);
    const deleteCommentAs = (actor: typeof admin, id = parent.id) => deleteComment(
      new Request(`${origin}/api/comments/${id}`, { method: "DELETE", headers: actor.headers }), { params: Promise.resolve({ commentId: id }) },
    );
    const reportCommentAs = (actor: typeof admin) => reportComment(new Request(`${origin}/api/comments/${parent.id}/reports`, {
      method: "POST", headers: actor.headers, body: JSON.stringify({ reason: "Contenu à examiner" }),
    }), commentParams);
    assert.equal((await deletePostAs(admin)).status, 403);
    assert.equal((await deleteCommentAs(admin)).status, 403);
    assert.equal((await deletePostAs(pending)).status, 403);
    assert.equal((await deleteCommentAs(pending)).status, 403);
    assert.equal((await reportCommentAs(secondAdmin)).status, 201);
    assert.equal((await deletePostAs(admin)).status, 403);
    assert.equal((await deleteCommentAs(member)).status, 403);
    const listedPosts = await (await content(admin, "posts")).json();
    assert.equal(listedPosts.items.find((item: { id: string }) => item.id === post.id)._count.reports, 0);
    const listedComments = await (await content(admin, "comments")).json();
    assert.equal(listedComments.items.find((item: { id: string }) => item.id === parent.id)._count.reports, 1);
    const managerComments = await (await getComments(new Request(`${origin}/api/posts/${post.id}/comments`, { headers: admin.headers }), postParams)).json();
    assert.equal(managerComments.find((item: { id: string }) => item.id === parent.id).hasPendingReport, true);
    const memberComments = await (await getComments(new Request(`${origin}/api/posts/${post.id}/comments`, { headers: member.headers }), postParams)).json();
    assert.equal(memberComments.find((item: { id: string }) => item.id === parent.id).hasPendingReport, false);
    const commentReport = await prisma.report.findFirstOrThrow({ where: { commentId: parent.id, status: "PENDING" } });
    assert.equal((await reviewReport(new Request(`${origin}/api/admin/reports/${commentReport.id}`, {
      method: "PATCH", headers: admin.headers, body: JSON.stringify({ status: "REVIEWED" }),
    }), { params: Promise.resolve({ reportId: commentReport.id }) })).status, 200);
    assert.equal((await deleteCommentAs(admin)).status, 403);
    const ownComment = await prisma.comment.create({ data: { postId: post.id, authorId: member.id, content: "Mon commentaire" } });
    assert.equal((await deleteCommentAs(member, ownComment.id)).status, 204);
    assert.equal((await reportCommentAs(member)).status, 201);
    assert.ok((await (await content(admin, "posts")).json()).items.some((item: { id: string }) => item.id === post.id));
    assert.ok((await (await content(admin, "comments")).json()).items.some((item: { id: string }) => item.id === parent.id));
    assert.equal((await deleteCommentAs(pending)).status, 204);
    assert.equal(await prisma.comment.findUnique({ where: { id: reply.id } }), null);
    const retainedPost = await prisma.post.create({ data: { communityId, categoryId: category.id, authorId: pending.id, title: "Publication conservée", content: "Contenu" } });
    postIds.push(retainedPost.id);
    assert.equal((await remove(admin, pending.id)).status, 204);
    assert.ok(await prisma.user.findUnique({ where: { id: pending.id } }));
    assert.ok(await prisma.post.findUnique({ where: { id: retainedPost.id } }));
    assert.equal((await getCommunity(new Request(`${origin}/api/communities/${communityId}`, { headers: pending.headers }), communityParams)).status, 403);
    assert.equal((await reportPost(new Request(`${origin}/api/posts/${post.id}/reports`, {
      method: "POST", headers: pending.headers, body: JSON.stringify({ reason: "Contenu à examiner" }),
    }), postParams)).status, 403);

    const foreign = await prisma.community.create({ data: { name: "Autre", shortName: "Autre", description: "Test", city: "Test" } });
    foreignId = foreign.id;
    await prisma.membership.create({ data: { communityId: foreign.id, userId: member.id } });
    assert.equal((await removeMember(new Request(`${origin}/api/admin/communities/${foreign.id}/members/${member.id}`, {
      method: "DELETE", headers: admin.headers,
    }), { params: Promise.resolve({ communityId: foreign.id, userId: member.id }) })).status, 403);
    await prisma.membership.delete({ where: { userId_communityId: { userId: member.id, communityId: foreign.id } } });
    const reportResponse = await reportPost(new Request(`${origin}/api/posts/${post.id}/reports`, {
      method: "POST", headers: member.headers, body: JSON.stringify({ reason: "Publication à examiner" }),
    }), postParams);
    assert.equal(reportResponse.status, 201);
    const flaggedPost = await (await getPost(new Request(`${origin}/api/posts/${post.id}`, { headers: admin.headers }), postParams)).json();
    assert.equal(flaggedPost.hasPendingReport, true);
    const postReport = await reportResponse.json();
    assert.equal((await reviewReport(new Request(`${origin}/api/admin/reports/${postReport.id}`, {
      method: "PATCH", headers: admin.headers, body: JSON.stringify({ status: "REVIEWED" }),
    }), { params: Promise.resolve({ reportId: postReport.id }) })).status, 200);
    assert.equal((await deletePostAs(admin)).status, 403);
    assert.equal((await reportPost(new Request(`${origin}/api/posts/${post.id}/reports`, {
      method: "POST", headers: member.headers, body: JSON.stringify({ reason: "À examiner à nouveau" }),
    }), postParams)).status, 201);
    assert.equal((await deletePostAs(admin)).status, 204);
    const ownPost = await prisma.post.create({ data: { communityId, categoryId: category.id, authorId: member.id, title: "Ma publication", content: "Contenu" } });
    postIds.push(ownPost.id);
    assert.equal((await deletePost(new Request(`${origin}/api/posts/${ownPost.id}`, { method: "DELETE", headers: member.headers }), { params: Promise.resolve({ postId: ownPost.id }) })).status, 204);

    await prisma.membership.createMany({ data: [
      { communityId: foreign.id, userId: admin.id, role: "ADMIN" },
      { communityId: foreign.id, userId: secondAdmin.id, role: "ADMIN" },
      { communityId: foreign.id, userId: pending.id, role: "MODERATOR" },
    ] });
    const foreignParams = { params: Promise.resolve({ communityId: foreign.id }) };
    const search = (actor: typeof admin) => searchInvitees(new Request(
      `${origin}/api/admin/communities/${foreign.id}/invitees?q=Test`, { headers: actor.headers },
    ), foreignParams);
    const invite = (actor: typeof admin) => inviteMember(new Request(
      `${origin}/api/admin/communities/${foreign.id}/invitations`, {
        method: "POST", headers: actor.headers, body: JSON.stringify({ userId: member.id, role: "ADMIN" }),
      },
    ), foreignParams);
    assert.equal((await search(pending)).status, 403);
    assert.equal((await invite(pending)).status, 403);
    assert.ok((await (await search(admin)).json()).some((person: { id: string }) => person.id === member.id));
    const firstInvitation = await invite(admin);
    assert.equal(firstInvitation.status, 201);
    const firstId = (await firstInvitation.json()).id as string;
    assert.equal((await invite(admin)).status, 409);
    assert.equal((await (await listInvitations(new Request(`${origin}/api/invitations`, { headers: admin.headers }))).json()).some((item: { id: string }) => item.id === firstId), false);
    assert.equal((await (await listInvitations(new Request(`${origin}/api/invitations`, { headers: member.headers }))).json()).some((item: { id: string }) => item.id === firstId), true);
    const respond = (actor: typeof admin, id: string, action: "accept" | "decline") => respondToInvitation(
      new Request(`${origin}/api/invitations/${id}`, { method: "PATCH", headers: actor.headers, body: JSON.stringify({ action }) }),
      { params: Promise.resolve({ invitationId: id }) },
    );
    assert.equal((await respond(secondAdmin, firstId, "accept")).status, 404);
    assert.equal((await respond(member, firstId, "decline")).status, 204);
    assert.equal(await prisma.membership.findUnique({ where: { userId_communityId: { userId: member.id, communityId: foreign.id } } }), null);
    assert.equal((await respond(member, firstId, "accept")).status, 409);
    const secondInvitation = await invite(admin);
    assert.equal(secondInvitation.status, 201);
    const secondId = (await secondInvitation.json()).id as string;
    const responses = await Promise.all([respond(member, secondId, "accept"), respond(member, secondId, "accept")]);
    assert.equal(responses.filter((response) => response.status === 204).length, 1);
    assert.equal(responses.filter((response) => response.status === 409).length, 1);
    assert.equal((await prisma.membership.findUniqueOrThrow({ where: { userId_communityId: { userId: member.id, communityId: foreign.id } } })).role, "ADMIN");
    const defaultProfile = await getProfile(new Request(`${origin}/api/profile?communityId=${communityId}`, { headers: member.headers }));
    const foreignProfile = await getProfile(new Request(`${origin}/api/profile?communityId=${foreign.id}`, { headers: member.headers }));
    assert.equal((await defaultProfile.json()).role, "member");
    assert.equal((await foreignProfile.json()).role, "admin");
    assert.equal((await getMembers(new Request(`${origin}/api/admin/communities/${communityId}/members`, { headers: member.headers }), communityParams)).status, 403);
    assert.equal((await getMembers(new Request(`${origin}/api/admin/communities/${foreign.id}/members`, { headers: member.headers }), foreignParams)).status, 200);
    await prisma.membership.update({ where: { userId_communityId: { userId: member.id, communityId: foreign.id } }, data: { role: "MEMBER" } });
    const removeForeign = (actor: typeof admin, target: string) => removeMember(
      new Request(`${origin}/api/admin/communities/${foreign.id}/members/${target}`, { method: "DELETE", headers: actor.headers }),
      { params: Promise.resolve({ communityId: foreign.id, userId: target }) },
    );
    const concurrent = await Promise.all([removeForeign(admin, secondAdmin.id), removeForeign(secondAdmin, admin.id)]);
    assert.equal(concurrent.filter((response) => response.status === 204).length, 1);
    assert.equal(await prisma.membership.count({ where: { communityId: foreign.id, role: "ADMIN", approved: true } }), 1);
  } finally {
    await prisma.post.deleteMany({ where: { id: { in: postIds } } });
    if (foreignId) await prisma.community.deleteMany({ where: { id: foreignId } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
});
