-- CreateTable
CREATE TABLE "FileNode" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "type" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" TEXT,
    "storagePath" TEXT,
    "mimeType" TEXT,
    "extension" TEXT,
    "sizeBytes" INTEGER,
    "checksum" TEXT,
    "uploadedAt" DATETIME,
    "uploadedByUserId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "metadata" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "FileNode_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "FileNode" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "FileNode_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FileNodeAccessRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fileNodeId" TEXT NOT NULL,
    "roleId" TEXT,
    "userId" TEXT,
    "effect" TEXT NOT NULL,
    "canView" BOOLEAN NOT NULL DEFAULT false,
    "canUpload" BOOLEAN NOT NULL DEFAULT false,
    "canDownload" BOOLEAN NOT NULL DEFAULT false,
    "canDelete" BOOLEAN NOT NULL DEFAULT false,
    "canManage" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FileNodeAccessRule_fileNodeId_fkey" FOREIGN KEY ("fileNodeId") REFERENCES "FileNode" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "FileNodeAccessRule_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "FileNodeAccessRule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "FileNodeAccessAudit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fileNodeId" TEXT NOT NULL,
    "userId" TEXT,
    "action" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "FileNodeAccessAudit_fileNodeId_fkey" FOREIGN KEY ("fileNodeId") REFERENCES "FileNode" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "FileNodeAccessAudit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "FileNode_parentId_name_idx" ON "FileNode"("parentId", "name");

-- CreateIndex
CREATE INDEX "FileNode_type_status_idx" ON "FileNode"("type", "status");

-- CreateIndex
CREATE INDEX "FileNode_uploadedByUserId_idx" ON "FileNode"("uploadedByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "FileNode_parentId_name_key" ON "FileNode"("parentId", "name");

-- CreateIndex
CREATE INDEX "FileNodeAccessRule_fileNodeId_idx" ON "FileNodeAccessRule"("fileNodeId");

-- CreateIndex
CREATE INDEX "FileNodeAccessRule_roleId_idx" ON "FileNodeAccessRule"("roleId");

-- CreateIndex
CREATE INDEX "FileNodeAccessRule_userId_idx" ON "FileNodeAccessRule"("userId");

-- CreateIndex
CREATE INDEX "FileNodeAccessAudit_fileNodeId_createdAt_idx" ON "FileNodeAccessAudit"("fileNodeId", "createdAt");

-- CreateIndex
CREATE INDEX "FileNodeAccessAudit_userId_createdAt_idx" ON "FileNodeAccessAudit"("userId", "createdAt");
