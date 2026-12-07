-- CreateTable
CREATE TABLE IF NOT EXISTS "Certificate" (
    "id" TEXT NOT NULL,
    "serial" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "courseSlug" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Certificate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Certificate_serial_key" ON "Certificate"("serial");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "Certificate_userId_courseSlug_key" ON "Certificate"("userId", "courseSlug");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Certificate_userId_issuedAt_idx" ON "Certificate"("userId", "issuedAt");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "Certificate" ADD CONSTRAINT "Certificate_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Backfill: anything already finished gets its certificate, dated the day the
-- course was completed rather than the day this migration ran.
INSERT INTO "Certificate" ("id", "serial", "userId", "courseSlug", "issuedAt")
SELECT
    'cert_' || cp."id",
    'CV-' || upper(substr(md5(cp."id"), 1, 4)) || '-' || upper(substr(md5(cp."id"), 5, 4)),
    cp."userId",
    cp.slug,
    cp."completedAt"
FROM "CourseProgress" cp
ON CONFLICT DO NOTHING;
