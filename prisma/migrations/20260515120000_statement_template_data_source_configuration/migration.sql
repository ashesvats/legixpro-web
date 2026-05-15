-- CreateTable
CREATE TABLE "DataSourceConfiguration" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sourceType" TEXT NOT NULL,
    "configuration" JSONB NOT NULL,
    "masterFileNodeId" TEXT,
    "transactionFileNodeId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DataSourceConfiguration_masterFileNodeId_fkey" FOREIGN KEY ("masterFileNodeId") REFERENCES "FileNode" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "DataSourceConfiguration_transactionFileNodeId_fkey" FOREIGN KEY ("transactionFileNodeId") REFERENCES "FileNode" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Template" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "labels" JSONB NOT NULL,
    "source" TEXT NOT NULL,
    "dataSource" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "approvalRequestedAt" DATETIME,
    "approvedAt" DATETIME,
    "publishedAt" DATETIME,
    "dataSourceConfigurationId" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "updatedByUserId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Template_dataSourceConfigurationId_fkey" FOREIGN KEY ("dataSourceConfigurationId") REFERENCES "DataSourceConfiguration" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Template_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Template_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Template" ("approvalRequestedAt", "approvedAt", "createdAt", "createdByUserId", "dataSource", "id", "labels", "name", "publishedAt", "source", "status", "updatedAt", "updatedByUserId", "version") SELECT "approvalRequestedAt", "approvedAt", "createdAt", "createdByUserId", "dataSource", "id", "labels", "name", "publishedAt", "source", "status", "updatedAt", "updatedByUserId", "version" FROM "Template";
DROP TABLE "Template";
ALTER TABLE "new_Template" RENAME TO "Template";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "DataSourceConfiguration_sourceType_idx" ON "DataSourceConfiguration"("sourceType");

-- CreateIndex
CREATE INDEX "DataSourceConfiguration_masterFileNodeId_idx" ON "DataSourceConfiguration"("masterFileNodeId");

-- CreateIndex
CREATE INDEX "DataSourceConfiguration_transactionFileNodeId_idx" ON "DataSourceConfiguration"("transactionFileNodeId");

-- CreateIndex
CREATE INDEX "Template_status_idx" ON "Template"("status");

-- CreateIndex
CREATE INDEX "Template_updatedAt_idx" ON "Template"("updatedAt");

-- CreateIndex
CREATE INDEX "Template_createdByUserId_idx" ON "Template"("createdByUserId");

-- CreateIndex
CREATE INDEX "Template_updatedByUserId_idx" ON "Template"("updatedByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "Template_dataSourceConfigurationId_key" ON "Template"("dataSourceConfigurationId");

-- CreateIndex
CREATE INDEX "Template_dataSourceConfigurationId_idx" ON "Template"("dataSourceConfigurationId");