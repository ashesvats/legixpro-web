-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerUid" TEXT NOT NULL,
    "transactionDate" DATETIME NOT NULL,
    "valueDate" DATETIME,
    "description" TEXT NOT NULL,
    "referenceNumber" TEXT,
    "transactionType" TEXT,
    "channel" TEXT,
    "depositAmount" REAL,
    "withdrawalAmount" REAL,
    "runningBalance" REAL,
    "currencyCode" TEXT NOT NULL DEFAULT 'INR',
    "source" TEXT,
    "metadata" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Transaction_customerUid_fkey" FOREIGN KEY ("customerUid") REFERENCES "Customer" ("uid") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "Transaction_customerUid_transactionDate_idx" ON "Transaction"("customerUid", "transactionDate");

-- CreateIndex
CREATE INDEX "Transaction_referenceNumber_idx" ON "Transaction"("referenceNumber");

-- CreateIndex
CREATE INDEX "Transaction_transactionType_idx" ON "Transaction"("transactionType");

-- CreateIndex
CREATE INDEX "Transaction_source_idx" ON "Transaction"("source");