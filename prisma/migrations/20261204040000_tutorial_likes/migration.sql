-- CreateTable
CREATE TABLE IF NOT EXISTS "TutorialLike" (
    "id" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "tutorialId" TEXT NOT NULL,

    CONSTRAINT "TutorialLike_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "TutorialLike_tutorialId_idx" ON "TutorialLike"("tutorialId");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "TutorialLike_userId_tutorialId_key" ON "TutorialLike"("userId", "tutorialId");

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "TutorialLike" ADD CONSTRAINT "TutorialLike_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "TutorialLike" ADD CONSTRAINT "TutorialLike_tutorialId_fkey" FOREIGN KEY ("tutorialId") REFERENCES "Tutorial"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
