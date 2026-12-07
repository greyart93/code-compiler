-- CreateTable
CREATE TABLE "SqlDataset" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "schema" TEXT NOT NULL,
    "tables" JSONB NOT NULL,
    "engine" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SqlDataset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SqlDataset_userId_updatedAt_idx" ON "SqlDataset"("userId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SqlDataset_userId_name_key" ON "SqlDataset"("userId", "name");

-- AddForeignKey
ALTER TABLE "SqlDataset" ADD CONSTRAINT "SqlDataset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
