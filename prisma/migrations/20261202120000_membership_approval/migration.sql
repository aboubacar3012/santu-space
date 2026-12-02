ALTER TABLE "memberships" ADD COLUMN "approved" BOOLEAN NOT NULL DEFAULT true;

CREATE INDEX "memberships_community_id_approved_idx" ON "memberships"("community_id", "approved");
