-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "uid" TEXT NOT NULL,
    "firstName" TEXT,
    "lastName" TEXT,
    "fullName" TEXT NOT NULL,
    "mobile" TEXT,
    "whatsapp" TEXT,
    "email" TEXT,
    "whatsappOpted" BOOLEAN NOT NULL DEFAULT false,
    "mobileOpted" BOOLEAN NOT NULL DEFAULT false,
    "emailOpted" BOOLEAN NOT NULL DEFAULT false,
    "deliveryOpted" BOOLEAN NOT NULL DEFAULT false,
    "metadata" JSONB,
    "createdByUserId" TEXT,
    "updatedByUserId" TEXT,
    "source" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Customer_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Customer_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Label" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT
);

-- CreateTable
CREATE TABLE "CustomerLabel" (
    "customerId" TEXT NOT NULL,
    "labelId" TEXT NOT NULL,

    PRIMARY KEY ("customerId", "labelId"),
    CONSTRAINT "CustomerLabel_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CustomerLabel_labelId_fkey" FOREIGN KEY ("labelId") REFERENCES "Label" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndexTable
CREATE VIRTUAL TABLE "CustomerSearch" USING fts5(
    "customerId" UNINDEXED,
    "fullName",
    "email",
    "mobile",
    "whatsapp",
    tokenize = 'unicode61 remove_diacritics 2'
);

-- CreateIndex
CREATE UNIQUE INDEX "Customer_uid_key" ON "Customer"("uid");

-- CreateIndex
CREATE INDEX "Customer_fullName_idx" ON "Customer"("fullName");

-- CreateIndex
CREATE INDEX "Customer_email_idx" ON "Customer"("email");

-- CreateIndex
CREATE INDEX "Customer_mobile_idx" ON "Customer"("mobile");

-- CreateIndex
CREATE INDEX "Customer_whatsapp_idx" ON "Customer"("whatsapp");

-- CreateIndex
CREATE INDEX "Customer_source_idx" ON "Customer"("source");

-- CreateIndex
CREATE INDEX "Customer_createdByUserId_idx" ON "Customer"("createdByUserId");

-- CreateIndex
CREATE INDEX "Customer_updatedByUserId_idx" ON "Customer"("updatedByUserId");

-- CreateIndex
CREATE UNIQUE INDEX "Label_name_key" ON "Label"("name");

-- CreateIndex
CREATE INDEX "CustomerLabel_labelId_idx" ON "CustomerLabel"("labelId");

-- SeedSearchIndex
INSERT INTO "CustomerSearch" ("customerId", "fullName", "email", "mobile", "whatsapp")
SELECT "id", "fullName", COALESCE("email", ''), COALESCE("mobile", ''), COALESCE("whatsapp", '')
FROM "Customer";

-- CreateTrigger
CREATE TRIGGER "CustomerSearch_after_insert" AFTER INSERT ON "Customer" BEGIN
    INSERT INTO "CustomerSearch" ("customerId", "fullName", "email", "mobile", "whatsapp")
    VALUES (NEW."id", NEW."fullName", COALESCE(NEW."email", ''), COALESCE(NEW."mobile", ''), COALESCE(NEW."whatsapp", ''));
END;

-- CreateTrigger
CREATE TRIGGER "CustomerSearch_after_delete" AFTER DELETE ON "Customer" BEGIN
    DELETE FROM "CustomerSearch" WHERE "customerId" = OLD."id";
END;

-- CreateTrigger
CREATE TRIGGER "CustomerSearch_after_update" AFTER UPDATE ON "Customer" BEGIN
    DELETE FROM "CustomerSearch" WHERE "customerId" = OLD."id";
    INSERT INTO "CustomerSearch" ("customerId", "fullName", "email", "mobile", "whatsapp")
    VALUES (NEW."id", NEW."fullName", COALESCE(NEW."email", ''), COALESCE(NEW."mobile", ''), COALESCE(NEW."whatsapp", ''));
END;
