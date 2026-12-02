ALTER TABLE "reports" ADD COLUMN "comment_id" TEXT;

CREATE INDEX "reports_comment_id_status_idx" ON "reports"("comment_id", "status");

ALTER TABLE "reports" ADD CONSTRAINT "reports_comment_id_fkey"
  FOREIGN KEY ("comment_id") REFERENCES "comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
