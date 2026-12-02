import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { prisma } from "../../src/lib/prisma";
import { auth } from "../../src/lib/auth";
import { GET as getCommunity } from "../../src/app/api/communities/[communityId]/route";
import { PATCH as updateMember } from "../../src/app/api/admin/communities/[communityId]/members/[userId]/route";
import { GET as getLogo, PUT as putLogo } from "../../src/app/api/communities/[communityId]/logo/route";
import { POST as createLink } from "../../src/app/api/admin/communities/[communityId]/invitation-link/route";
import { POST as requestMembership } from "../../src/app/api/invitation-links/[token]/route";

const origin = process.env.BETTER_AUTH_URL;
if (!origin || !process.env.SANTU_COMMUNITY_ID) throw new Error("La communauté et l'URL de test doivent être configurées.");
after(async () => { await prisma.$disconnect(); });

test("logo administrable et lien partagé avec demandes à valider", async () => {
  const ids: string[] = [];
  let foreignId: string | undefined;
  async function signup() {
    const email = `link-test-${randomUUID()}@example.invalid`;
    const response = await auth.handler(new Request(`${origin}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { origin: origin!, "content-type": "application/json" },
      body: JSON.stringify({ email, password: randomBytes(32).toString("base64url"), name: "Test Membre", firstName: "Test", lastName: "Membre" }),
    }));
    assert.equal(response.status, 200);
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    ids.push(user.id);
    const cookie = response.headers.getSetCookie().find((item) => item.includes("session_token="))?.split(";")[0];
    assert.ok(cookie);
    return { id: user.id, headers: { cookie, origin: origin! } };
  }
  try {
    const admin = await signup();
    const first = await signup();
    const second = await signup();
    const foreign = await prisma.community.create({
      data: { name: "Test invitations", shortName: "TI", description: "Communauté de test", city: "Test" },
    });
    foreignId = foreign.id;
    await prisma.membership.create({ data: { communityId: foreign.id, userId: admin.id, role: "ADMIN" } });
    const params = { params: Promise.resolve({ communityId: foreign.id }) };
    const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=", "base64"));
    const upload = (actor: typeof admin, key: string) => putLogo(
      new Request(`${origin}/api/communities/${foreign.id}/logo`, {
        method: "PUT", headers: { ...actor.headers, "content-type": "application/json" }, body: JSON.stringify({ key }),
      }), params,
    );
    assert.equal((await upload(first, `communities/${foreign.id}/community-logo/${first.id}/${crypto.randomUUID()}.png`)).status, 403);
    assert.equal((await upload(admin, "not-a-valid-key")).status, 422);
    const logo = (actor: typeof admin) => getLogo(new Request(`${origin}/api/communities/${foreign.id}/logo`, { headers: actor.headers }), params);
    assert.equal((await logo(admin)).status, 404);
    await prisma.communityLogo.create({ data: { communityId: foreign.id, content: png, contentType: "image/png" } });
    assert.equal((await logo(first)).status, 403);
    const fetched = await logo(admin);
    assert.equal(fetched.headers.get("content-type"), "image/png");
    assert.deepEqual(new Uint8Array(await fetched.arrayBuffer()), png);
    assert.ok((await (await getCommunity(new Request(`${origin}/api/communities/${foreign.id}`, { headers: admin.headers }), params)).json()).logoUpdatedAt);
    const create = (actor: typeof admin) => createLink(new Request(`${origin}/api/admin/communities/${foreign.id}/invitation-link`, {
      method: "POST", headers: actor.headers,
    }), params);
    const join = (actor: typeof admin, token: string) => requestMembership(new Request(`${origin}/api/invitation-links/${token}`, {
      method: "POST", headers: actor.headers,
    }), { params: Promise.resolve({ token }) });
    assert.equal((await create(first)).status, 403);
    assert.equal((await createLink(new Request(`${origin}/api/admin/communities/${foreign.id}/invitation-link`, {
      method: "POST", headers: { ...admin.headers, origin: "https://invalid.example" },
    }), params)).status, 403);
    const before = Date.now();
    const link = await (await create(admin)).json() as { token: string; expiresAt: string };
    const after = Date.now();
    const expiry = new Date(link.expiresAt).getTime();
    assert.ok(expiry >= before + 7 * 24 * 60 * 60 * 1000);
    assert.ok(expiry <= after + 7 * 24 * 60 * 60 * 1000);
    assert.equal((await join(first, link.token)).status, 200);
    assert.equal((await join(first, link.token)).status, 200);
    await prisma.membership.update({
      where: { userId_communityId: { userId: second.id, communityId: process.env.SANTU_COMMUNITY_ID! } },
      data: { approved: false },
    });
    assert.equal((await join(second, link.token)).status, 403);
    await prisma.membership.update({
      where: { userId_communityId: { userId: second.id, communityId: process.env.SANTU_COMMUNITY_ID! } },
      data: { approved: true },
    });
    assert.equal((await join(second, link.token)).status, 200);
    const membership = await prisma.membership.findUniqueOrThrow({ where: { userId_communityId: { userId: first.id, communityId: foreign.id } } });
    assert.equal(membership.approved, false);
    assert.equal(membership.role, "MEMBER");
    assert.equal((await getCommunity(new Request(`${origin}/api/communities/${foreign.id}`, { headers: first.headers }), params)).status, 403);
    assert.equal((await updateMember(new Request(`${origin}/api/admin/communities/${foreign.id}/members/${first.id}`, {
      method: "PATCH", headers: { ...admin.headers, "content-type": "application/json" }, body: JSON.stringify({ action: "approve" }),
    }), { params: Promise.resolve({ communityId: foreign.id, userId: first.id }) })).status, 204);
    assert.equal((await (await join(first, link.token)).json()).status, "member");
    const replacement = await (await create(admin)).json() as { token: string };
    assert.equal((await join(first, link.token)).status, 404);
    await prisma.communityInvitationLink.update({ where: { communityId: foreign.id }, data: { expiresAt: new Date(0) } });
    assert.equal((await join(first, replacement.token)).status, 404);
    assert.equal((await join(first, "bad")).status, 404);
  } finally {
    if (foreignId) await prisma.community.deleteMany({ where: { id: foreignId } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
  }
});
