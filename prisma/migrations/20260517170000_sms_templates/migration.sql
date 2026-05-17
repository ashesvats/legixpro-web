-- CreateTable
CREATE TABLE "SmsTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "variableKeys" JSONB NOT NULL,
    "templateVariables" JSONB NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "updatedByUserId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SmsTemplate_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "SmsTemplate_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "SmsTemplate_name_idx" ON "SmsTemplate"("name");

-- CreateIndex
CREATE INDEX "SmsTemplate_updatedAt_idx" ON "SmsTemplate"("updatedAt");

-- CreateIndex
CREATE INDEX "SmsTemplate_createdByUserId_idx" ON "SmsTemplate"("createdByUserId");

-- CreateIndex
CREATE INDEX "SmsTemplate_updatedByUserId_idx" ON "SmsTemplate"("updatedByUserId");