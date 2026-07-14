-- Replace the workflow lifecycle enum (DRAFT/PUBLISHED/ARCHIVED -> ACTIVE/INACTIVE/ARCHIVE),
-- add a runtime "stage" field (IDLE/IN_PROGRESS/ERROR), drop Workflow.publishedAt,
-- and remove the isDemo column from EmailLog/SmsLog.

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;

CREATE TABLE "new_EmailLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workflowId" TEXT NOT NULL,
    "workflowRunId" TEXT NOT NULL,
    "workflowRunStepId" TEXT,
    "communicationRunId" TEXT,
    "templateId" TEXT,
    "customerId" TEXT NOT NULL,
    "customerUid" TEXT NOT NULL,
    "recipient" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "isTestRun" BOOLEAN NOT NULL DEFAULT false,
    "providerMode" TEXT NOT NULL DEFAULT 'DUMMY',
    "requestPayload" JSONB,
    "renderedPayload" JSONB,
    "responsePayload" JSONB,
    "errorPayload" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EmailLog_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "Workflow" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EmailLog_workflowRunId_fkey" FOREIGN KEY ("workflowRunId") REFERENCES "WorkflowRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EmailLog_workflowRunStepId_fkey" FOREIGN KEY ("workflowRunStepId") REFERENCES "WorkflowRunStep" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "EmailLog_communicationRunId_fkey" FOREIGN KEY ("communicationRunId") REFERENCES "CommunicationRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_EmailLog" ("communicationRunId", "createdAt", "customerId", "customerUid", "errorPayload", "id", "isTestRun", "providerMode", "recipient", "renderedPayload", "requestPayload", "responsePayload", "status", "templateId", "updatedAt", "workflowId", "workflowRunId", "workflowRunStepId") SELECT "communicationRunId", "createdAt", "customerId", "customerUid", "errorPayload", "id", "isTestRun", "providerMode", "recipient", "renderedPayload", "requestPayload", "responsePayload", "status", "templateId", "updatedAt", "workflowId", "workflowRunId", "workflowRunStepId" FROM "EmailLog";
DROP TABLE "EmailLog";
ALTER TABLE "new_EmailLog" RENAME TO "EmailLog";
CREATE INDEX "EmailLog_workflowId_createdAt_idx" ON "EmailLog"("workflowId", "createdAt");
CREATE INDEX "EmailLog_workflowRunId_createdAt_idx" ON "EmailLog"("workflowRunId", "createdAt");
CREATE INDEX "EmailLog_workflowRunStepId_idx" ON "EmailLog"("workflowRunStepId");
CREATE INDEX "EmailLog_communicationRunId_idx" ON "EmailLog"("communicationRunId");
CREATE INDEX "EmailLog_status_createdAt_idx" ON "EmailLog"("status", "createdAt");
CREATE INDEX "EmailLog_isTestRun_createdAt_idx" ON "EmailLog"("isTestRun", "createdAt");

CREATE TABLE "new_SmsLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workflowId" TEXT NOT NULL,
    "workflowRunId" TEXT NOT NULL,
    "workflowRunStepId" TEXT,
    "communicationRunId" TEXT,
    "templateId" TEXT,
    "customerId" TEXT NOT NULL,
    "customerUid" TEXT NOT NULL,
    "recipient" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "isTestRun" BOOLEAN NOT NULL DEFAULT false,
    "providerMode" TEXT NOT NULL DEFAULT 'DUMMY',
    "requestPayload" JSONB,
    "renderedPayload" JSONB,
    "responsePayload" JSONB,
    "errorPayload" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SmsLog_workflowId_fkey" FOREIGN KEY ("workflowId") REFERENCES "Workflow" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SmsLog_workflowRunId_fkey" FOREIGN KEY ("workflowRunId") REFERENCES "WorkflowRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SmsLog_workflowRunStepId_fkey" FOREIGN KEY ("workflowRunStepId") REFERENCES "WorkflowRunStep" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "SmsLog_communicationRunId_fkey" FOREIGN KEY ("communicationRunId") REFERENCES "CommunicationRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_SmsLog" ("communicationRunId", "createdAt", "customerId", "customerUid", "errorPayload", "id", "isTestRun", "providerMode", "recipient", "renderedPayload", "requestPayload", "responsePayload", "status", "templateId", "updatedAt", "workflowId", "workflowRunId", "workflowRunStepId") SELECT "communicationRunId", "createdAt", "customerId", "customerUid", "errorPayload", "id", "isTestRun", "providerMode", "recipient", "renderedPayload", "requestPayload", "responsePayload", "status", "templateId", "updatedAt", "workflowId", "workflowRunId", "workflowRunStepId" FROM "SmsLog";
DROP TABLE "SmsLog";
ALTER TABLE "new_SmsLog" RENAME TO "SmsLog";
CREATE INDEX "SmsLog_workflowId_createdAt_idx" ON "SmsLog"("workflowId", "createdAt");
CREATE INDEX "SmsLog_workflowRunId_createdAt_idx" ON "SmsLog"("workflowRunId", "createdAt");
CREATE INDEX "SmsLog_workflowRunStepId_idx" ON "SmsLog"("workflowRunStepId");
CREATE INDEX "SmsLog_communicationRunId_idx" ON "SmsLog"("communicationRunId");
CREATE INDEX "SmsLog_status_createdAt_idx" ON "SmsLog"("status", "createdAt");
CREATE INDEX "SmsLog_isTestRun_createdAt_idx" ON "SmsLog"("isTestRun", "createdAt");

CREATE TABLE "new_Workflow" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "stage" TEXT NOT NULL DEFAULT 'IDLE',
    "definition" JSONB NOT NULL,
    "editorState" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdByUserId" TEXT NOT NULL,
    "updatedByUserId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Workflow_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Workflow_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Workflow" ("createdAt", "createdByUserId", "definition", "description", "editorState", "id", "name", "status", "stage", "updatedAt", "updatedByUserId", "version")
SELECT "createdAt", "createdByUserId", "definition", "description", "editorState", "id", "name",
    CASE "status"
        WHEN 'DRAFT' THEN 'ACTIVE'
        WHEN 'PUBLISHED' THEN 'ACTIVE'
        WHEN 'ARCHIVED' THEN 'ARCHIVE'
        ELSE 'ACTIVE'
    END,
    'IDLE',
    "updatedAt", "updatedByUserId", "version"
FROM "Workflow";
DROP TABLE "Workflow";
ALTER TABLE "new_Workflow" RENAME TO "Workflow";
CREATE INDEX "Workflow_status_idx" ON "Workflow"("status");
CREATE INDEX "Workflow_stage_idx" ON "Workflow"("stage");
CREATE INDEX "Workflow_updatedAt_idx" ON "Workflow"("updatedAt");
CREATE INDEX "Workflow_createdByUserId_idx" ON "Workflow"("createdByUserId");
CREATE INDEX "Workflow_updatedByUserId_idx" ON "Workflow"("updatedByUserId");

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
