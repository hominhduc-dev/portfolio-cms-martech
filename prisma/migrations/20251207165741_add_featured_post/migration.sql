-- DropIndex
DROP INDEX "Post_status_publishedAt_idx";

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "featured" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Post_featured_status_publishedAt_idx" ON "Post"("featured", "status", "publishedAt");
