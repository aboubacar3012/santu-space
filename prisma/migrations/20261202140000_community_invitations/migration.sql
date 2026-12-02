CREATE TYPE "CommunityInvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

CREATE TABLE "community_invitations" (
  "id" TEXT NOT NULL,
  "community_id" TEXT NOT NULL,
  "inviter_id" TEXT NOT NULL,
  "invitee_id" TEXT NOT NULL,
  "role" "MembershipRole" NOT NULL,
  "status" "CommunityInvitationStatus" NOT NULL DEFAULT 'PENDING',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "responded_at" TIMESTAMP(3),
  CONSTRAINT "community_invitations_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "community_invitations_invitee_id_status_created_at_idx"
  ON "community_invitations"("invitee_id", "status", "created_at");
CREATE UNIQUE INDEX "community_invitations_one_pending_idx"
  ON "community_invitations"("community_id", "invitee_id") WHERE "status" = 'PENDING';

ALTER TABLE "community_invitations" ADD CONSTRAINT "community_invitations_community_id_fkey"
  FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "community_invitations" ADD CONSTRAINT "community_invitations_inviter_id_fkey"
  FOREIGN KEY ("inviter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "community_invitations" ADD CONSTRAINT "community_invitations_invitee_id_fkey"
  FOREIGN KEY ("invitee_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
