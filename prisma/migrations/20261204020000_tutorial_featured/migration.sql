-- AlterTable
ALTER TABLE "Tutorial" ADD COLUMN IF NOT EXISTS "featured" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Tutorial_published_featured_createdAt_idx" ON "Tutorial"("published", "featured", "createdAt");
