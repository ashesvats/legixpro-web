-- CreateTable
CREATE TABLE "EmailLog" (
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
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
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

-- CreateTable
CREATE TABLE "SmsLog" (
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
    "isDemo" BOOLEAN NOT NULL DEFAULT false,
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

-- CreateIndex
CREATE INDEX "EmailLog_workflowId_createdAt_idx" ON "EmailLog"("workflowId", "createdAt");

-- CreateIndex
CREATE INDEX "EmailLog_workflowRunId_createdAt_idx" ON "EmailLog"("workflowRunId", "createdAt");

-- CreateIndex
CREATE INDEX "EmailLog_workflowRunStepId_idx" ON "EmailLog"("workflowRunStepId");

-- CreateIndex
CREATE INDEX "EmailLog_communicationRunId_idx" ON "EmailLog"("communicationRunId");

-- CreateIndex
CREATE INDEX "EmailLog_status_createdAt_idx" ON "EmailLog"("status", "createdAt");

-- CreateIndex
CREATE INDEX "EmailLog_isTestRun_createdAt_idx" ON "EmailLog"("isTestRun", "createdAt");

-- CreateIndex
CREATE INDEX "EmailLog_isDemo_createdAt_idx" ON "EmailLog"("isDemo", "createdAt");

-- CreateIndex
CREATE INDEX "SmsLog_workflowId_createdAt_idx" ON "SmsLog"("workflowId", "createdAt");

-- CreateIndex
CREATE INDEX "SmsLog_workflowRunId_createdAt_idx" ON "SmsLog"("workflowRunId", "createdAt");

-- CreateIndex
CREATE INDEX "SmsLog_workflowRunStepId_idx" ON "SmsLog"("workflowRunStepId");

-- CreateIndex
CREATE INDEX "SmsLog_communicationRunId_idx" ON "SmsLog"("communicationRunId");

-- CreateIndex
CREATE INDEX "SmsLog_status_createdAt_idx" ON "SmsLog"("status", "createdAt");

-- CreateIndex
CREATE INDEX "SmsLog_isTestRun_createdAt_idx" ON "SmsLog"("isTestRun", "createdAt");

-- CreateIndex
CREATE INDEX "SmsLog_isDemo_createdAt_idx" ON "SmsLog"("isDemo", "createdAt");
