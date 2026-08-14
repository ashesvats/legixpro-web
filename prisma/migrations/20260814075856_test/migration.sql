/*
  Warnings:

  - You are about to drop the column `searchVector` on the `Customer` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "Customer_searchVector_gin_idx";

-- AlterTable
ALTER TABLE "Customer" DROP COLUMN "searchVector";
