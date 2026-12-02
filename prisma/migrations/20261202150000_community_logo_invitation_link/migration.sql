CREATE TABLE "community_logos" (
    "community_id" TEXT NOT NULL,
    "content" BYTEA NOT NULL,
    "content_type" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "community_logos_pkey" PRIMARY KEY ("community_id"),
    CONSTRAINT "community_logos_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "community_invitation_links" (
    "community_id" TEXT NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "community_invitation_links_pkey" PRIMARY KEY ("community_id"),
    CONSTRAINT "community_invitation_links_community_id_fkey" FOREIGN KEY ("community_id") REFERENCES "communities"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "community_invitation_links_token_hash_key" ON "community_invitation_links"("token_hash");
