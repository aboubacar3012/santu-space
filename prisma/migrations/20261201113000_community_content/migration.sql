ALTER TABLE "public"."communities"
ADD COLUMN "banner_label" TEXT NOT NULL DEFAULT '',
ADD COLUMN "rules" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
