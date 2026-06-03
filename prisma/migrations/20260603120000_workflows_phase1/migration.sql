-- CreateTable
CREATE TABLE "WorkflowAudience" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "customerFilterId" TEXT NOT NULL,
    "transactionFilterId" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "updatedByUserId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WorkflowAudience_customerFilterId_fkey" FOREIGN KEY ("customerFilterId") REFERENCES "CustomerFilter" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "WorkflowAudience_transactionFilterId_fkey" FOREIGN KEY ("transactionFilterId") REFERENCES "TransactionFilter" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "WorkflowAudience_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "WorkflowAudience_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WorkflowDocumentDefinition" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "statementTemplateId" TEXT NOT NULL,
    "outputFormat" TEXT NOT NULL DEFAULT 'PDF',
    "storageFolderNodeId" TEXT,
    "filenamePattern" TEXT NOT NULL,
    "linkTtlDays" INTEGER NOT NULL DEFAULT 30,
    "createdByUserId" TEXT NOT NULL,
    "updatedByUserId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WorkflowDocumentDefinition_statementTemplateId_fkey" FOREIGN KEY ("statementTemplateId") REFERENCES "Template" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "WorkflowDocumentDefinition_storageFolderNodeId_fkey" FOREIGN KEY ("storageFolderNodeId") REFERENCES "FileNode" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "WorkflowDocumentDefinition_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "WorkflowDocumentDefinition_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WorkflowDefinition" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "triggerType" TEXT NOT NULL,
    "triggerConfig" JSONB NOT NULL,
    "draftGraph" JSONB NOT NULL,
    "compiledDefinition" JSONB,
    "version" INTEGER NOT NULL DEFAULT 1,
    "submittedAt" DATETIME,
    "approvedAt" DATETIME,
    "activatedAt" DATETIME,
    "createdByUserId" TEXT NOT NULL,
    "updatedByUserId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WorkflowDefinition_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "WorkflowDefinition_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "WorkflowAudience_name_idx" ON "WorkflowAudience"("name");

-- CreateIndex
CREATE INDEX "WorkflowAudience_customerFilterId_idx" ON "WorkflowAudience"("customerFilterId");

-- CreateIndex
CREATE INDEX "WorkflowAudience_transactionFilterId_idx" ON "WorkflowAudience"("transactionFilterId");

-- CreateIndex
CREATE INDEX "WorkflowAudience_updatedAt_idx" ON "WorkflowAudience"("updatedAt");

-- CreateIndex
CREATE INDEX "WorkflowAudience_createdByUserId_idx" ON "WorkflowAudience"("createdByUserId");

-- CreateIndex
CREATE INDEX "WorkflowAudience_updatedByUserId_idx" ON "WorkflowAudience"("updatedByUserId");

-- CreateIndex
CREATE INDEX "WorkflowDocumentDefinition_name_idx" ON "WorkflowDocumentDefinition"("name");

-- CreateIndex
CREATE INDEX "WorkflowDocumentDefinition_statementTemplateId_idx" ON "WorkflowDocumentDefinition"("statementTemplateId");

-- CreateIndex
CREATE INDEX "WorkflowDocumentDefinition_storageFolderNodeId_idx" ON "WorkflowDocumentDefinition"("storageFolderNodeId");

-- CreateIndex
CREATE INDEX "WorkflowDocumentDefinition_updatedAt_idx" ON "WorkflowDocumentDefinition"("updatedAt");

-- CreateIndex
CREATE INDEX "WorkflowDocumentDefinition_createdByUserId_idx" ON "WorkflowDocumentDefinition"("createdByUserId");

-- CreateIndex
CREATE INDEX "WorkflowDocumentDefinition_updatedByUserId_idx" ON "WorkflowDocumentDefinition"("updatedByUserId");

-- CreateIndex
CREATE INDEX "WorkflowDefinition_status_idx" ON "WorkflowDefinition"("status");

-- CreateIndex
CREATE INDEX "WorkflowDefinition_triggerType_idx" ON "WorkflowDefinition"("triggerType");

-- CreateIndex
CREATE INDEX "WorkflowDefinition_updatedAt_idx" ON "WorkflowDefinition"("updatedAt");

-- CreateIndex
CREATE INDEX "WorkflowDefinition_createdByUserId_idx" ON "WorkflowDefinition"("createdByUserId");

-- CreateIndex
CREATE INDEX "WorkflowDefinition_updatedByUserId_idx" ON "WorkflowDefinition"("updatedByUserId");
