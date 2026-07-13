-- CreateTable
CREATE TABLE "Workflow" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "definition" JSONB NOT NULL,
    "editorState" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "publishedAt" DATETIME,
    "createdByUserId" TEXT NOT NULL,
    "updatedByUserId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Workflow_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Workflow_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WorkflowRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workflowId" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "triggerType" TEXT NOT NULL,
    "inputSnapshot" JSONB,
    "outputSnapshot" JSONB,
    "errorSnapshot" JSONB,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WorkflowRun_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "Workflow" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WorkflowRunStep" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workflowRunId" TEXT NOT NULL,
    "nodeId" TEXT NOT NULL,
    "nodeType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "inputSnapshot" JSONB,
    "outputSnapshot" JSONB,
    "errorSnapshot" JSONB,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WorkflowRunStep_workflowRunId_fkey" FOREIGN KEY ("workflowRunId") REFERENCES "WorkflowRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CommunicationRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workflowRunId" TEXT NOT NULL,
    "workflowRunStepId" TEXT,
    "channel" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "templateId" TEXT,
    "recipientSnapshot" JSONB,
    "payloadSnapshot" JSONB,
    "errorSnapshot" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CommunicationRun_workflowRunId_fkey" FOREIGN KEY ("workflowRunId") REFERENCES "WorkflowRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CommunicationRun_workflowRunStepId_fkey" FOREIGN KEY ("workflowRunStepId") REFERENCES "WorkflowRunStep" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CommunicationRunEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "communicationRunId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CommunicationRunEvent_communicationRunId_fkey" FOREIGN KEY ("communicationRunId") REFERENCES "CommunicationRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "GeneratedArtifact" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workflowRunId" TEXT NOT NULL,
    "workflowRunStepId" TEXT,
    "nodeId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "fileNodeId" TEXT,
    "metadata" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GeneratedArtifact_workflowRunId_fkey" FOREIGN KEY ("workflowRunId") REFERENCES "WorkflowRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "GeneratedArtifact_workflowRunStepId_fkey" FOREIGN KEY ("workflowRunStepId") REFERENCES "WorkflowRunStep" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "GeneratedArtifact_fileNodeId_fkey" FOREIGN KEY ("fileNodeId") REFERENCES "FileNode" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Workflow_status_idx" ON "Workflow"("status");
CREATE INDEX "Workflow_updatedAt_idx" ON "Workflow"("updatedAt");
CREATE INDEX "Workflow_createdByUserId_idx" ON "Workflow"("createdByUserId");
CREATE INDEX "Workflow_updatedByUserId_idx" ON "Workflow"("updatedByUserId");
CREATE INDEX "WorkflowRun_workflowId_createdAt_idx" ON "WorkflowRun"("workflowId", "createdAt");
CREATE INDEX "WorkflowRun_status_createdAt_idx" ON "WorkflowRun"("status", "createdAt");
CREATE INDEX "WorkflowRunStep_workflowRunId_nodeId_idx" ON "WorkflowRunStep"("workflowRunId", "nodeId");
CREATE INDEX "WorkflowRunStep_status_createdAt_idx" ON "WorkflowRunStep"("status", "createdAt");
CREATE INDEX "CommunicationRun_workflowRunId_createdAt_idx" ON "CommunicationRun"("workflowRunId", "createdAt");
CREATE INDEX "CommunicationRun_workflowRunStepId_idx" ON "CommunicationRun"("workflowRunStepId");
CREATE INDEX "CommunicationRun_status_createdAt_idx" ON "CommunicationRun"("status", "createdAt");
CREATE INDEX "CommunicationRunEvent_communicationRunId_createdAt_idx" ON "CommunicationRunEvent"("communicationRunId", "createdAt");
CREATE INDEX "GeneratedArtifact_workflowRunId_createdAt_idx" ON "GeneratedArtifact"("workflowRunId", "createdAt");
CREATE INDEX "GeneratedArtifact_workflowRunStepId_idx" ON "GeneratedArtifact"("workflowRunStepId");
CREATE INDEX "GeneratedArtifact_fileNodeId_idx" ON "GeneratedArtifact"("fileNodeId");

INSERT INTO "Permission" ("id", "name", "description", "createdAt")
SELECT lower(hex(randomblob(16))), 'workflows:view', 'View workflow definitions, runs, and editor state.', CURRENT_TIMESTAMP
WHERE NOT EXISTS (
    SELECT 1 FROM "Permission" WHERE "name" = 'workflows:view'
);

INSERT INTO "Permission" ("id", "name", "description", "createdAt")
SELECT lower(hex(randomblob(16))), 'workflows:manage', 'Create, edit, publish, and manage workflows.', CURRENT_TIMESTAMP
WHERE NOT EXISTS (
    SELECT 1 FROM "Permission" WHERE "name" = 'workflows:manage'
);

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."name" IN ('workflows:view', 'workflows:manage')
WHERE r."name" IN ('admin', 'template-manager')
  AND NOT EXISTS (
      SELECT 1
      FROM "RolePermission" rp
      WHERE rp."roleId" = r."id" AND rp."permissionId" = p."id"
  );
