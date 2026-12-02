ALTER TABLE "communities" ADD COLUMN "logo_key" TEXT,
ADD COLUMN "logo_updated_at" TIMESTAMP(3);

ALTER TABLE "posts" DROP COLUMN "attachment_url",
ADD COLUMN "attachment_key" TEXT,
ADD COLUMN "attachment_name" TEXT,
ADD COLUMN "attachment_size" INTEGER,
ADD COLUMN "attachment_type" TEXT;
