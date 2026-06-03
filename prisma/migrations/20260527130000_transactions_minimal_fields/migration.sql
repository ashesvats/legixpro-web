PRAGMA foreign_keys=OFF;

CREATE TABLE "new_Transaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "customerUid" TEXT NOT NULL,
    "transactionDate" DATETIME NOT NULL,
    "description" TEXT NOT NULL,
    "referenceNumber" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Transaction_customerUid_fkey" FOREIGN KEY ("customerUid") REFERENCES "Customer" ("uid") ON DELETE RESTRICT ON UPDATE CASCADE
);

INSERT INTO "new_Transaction" (
    "id",
    "customerUid",
    "transactionDate",
    "description",
    "referenceNumber",
    "createdAt",
    "updatedAt"
)
SELECT
    "id",
    "customerUid",
    "transactionDate",
    "description",
    "referenceNumber",
    "createdAt",
    "updatedAt"
FROM "Transaction";

DROP TABLE "Transaction";
ALTER TABLE "new_Transaction" RENAME TO "Transaction";

CREATE INDEX "Transaction_customerUid_transactionDate_idx" ON "Transaction"("customerUid", "transactionDate");
CREATE INDEX "Transaction_referenceNumber_idx" ON "Transaction"("referenceNumber");

PRAGMA foreign_key_check;
PRAGMA foreign_keys=ON;