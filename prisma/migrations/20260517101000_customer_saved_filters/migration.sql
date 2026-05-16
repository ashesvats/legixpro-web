-- CreateTable
CREATE TABLE "CustomerFilter" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "definition" JSONB NOT NULL,
    "createdByUserId" TEXT,
    "updatedByUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CustomerFilter_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "CustomerFilter_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "CustomerFilter_name_idx" ON "CustomerFilter"("name");

-- CreateIndex
CREATE INDEX "CustomerFilter_createdByUserId_idx" ON "CustomerFilter"("createdByUserId");

-- CreateIndex
CREATE INDEX "CustomerFilter_updatedByUserId_idx" ON "CustomerFilter"("updatedByUserId");

-- CreateIndex
CREATE INDEX "CustomerFilter_updatedAt_idx" ON "CustomerFilter"("updatedAt");