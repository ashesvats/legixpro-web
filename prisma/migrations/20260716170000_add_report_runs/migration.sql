-- Durable lifecycle/audit records for Report Studio executions.
CREATE TABLE "ReportRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reportId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "actorUserId" TEXT,
    "requestInput" JSONB,
    "resolvedDataSnapshot" JSONB,
    "manifestSnapshot" JSONB,
    "definitionHash" TEXT,
    "outputStoragePath" TEXT,
    "outputFileName" TEXT,
    "outputMimeType" TEXT,
    "outputSizeBytes" INTEGER,
    "outputChecksum" TEXT,
    "pageCount" INTEGER,
    "warnings" JSONB,
    "errorStage" TEXT,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "errorDetails" JSONB,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    "durationMs" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ReportRun_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "ReportRun_reportId_startedAt_idx" ON "ReportRun"("reportId", "startedAt");
CREATE INDEX "ReportRun_status_startedAt_idx" ON "ReportRun"("status", "startedAt");
CREATE INDEX "ReportRun_actorUserId_startedAt_idx" ON "ReportRun"("actorUserId", "startedAt");
CREATE INDEX "ReportRun_outputStoragePath_idx" ON "ReportRun"("outputStoragePath");
