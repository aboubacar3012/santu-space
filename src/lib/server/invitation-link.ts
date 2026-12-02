import { createHash, randomBytes } from "node:crypto";

export const INVITATION_LINK_PATTERN = /^[A-Za-z0-9_-]{43}$/;
export const INVITATION_LINK_DURATION = 7 * 24 * 60 * 60 * 1000;

export function createInvitationToken() {
  return randomBytes(32).toString("base64url");
}

export function hashInvitationToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
