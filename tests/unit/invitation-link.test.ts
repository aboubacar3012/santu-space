import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { createInvitationToken, hashInvitationToken, INVITATION_LINK_PATTERN } from "../../src/lib/server/invitation-link";

test("les liens générés sont compatibles avec une URL et leur empreinte dépend du jeton complet", () => {
  const token = createInvitationToken();
  assert.match(token, INVITATION_LINK_PATTERN);
  assert.equal(hashInvitationToken(token), createHash("sha256").update(token).digest("hex"));
  const modified = `${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`;
  assert.notEqual(hashInvitationToken(token), hashInvitationToken(modified));
  assert.doesNotMatch(`${token}/`, INVITATION_LINK_PATTERN);
  assert.doesNotMatch(token.slice(1), INVITATION_LINK_PATTERN);
});
