-- CreateTable
CREATE TABLE "TransactionFilter" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "customerFilterId" TEXT NOT NULL,
    "definition" JSONB NOT NULL,
    "createdByUserId" TEXT,
    "updatedByUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "TransactionFilter_customerFilterId_fkey" FOREIGN KEY ("customerFilterId") REFERENCES "CustomerFilter" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "TransactionFilter_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TransactionFilter_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "TransactionFilter_name_idx" ON "TransactionFilter"("name");

-- CreateIndex
CREATE INDEX "TransactionFilter_customerFilterId_idx" ON "TransactionFilter"("customerFilterId");

-- CreateIndex
CREATE INDEX "TransactionFilter_createdByUserId_idx" ON "TransactionFilter"("createdByUserId");

-- CreateIndex
CREATE INDEX "TransactionFilter_updatedByUserId_idx" ON "TransactionFilter"("updatedByUserId");

-- CreateIndex
CREATE INDEX "TransactionFilter_updatedAt_idx" ON "TransactionFilter"("updatedAt");