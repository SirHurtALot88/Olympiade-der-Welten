-- CreateTable
CREATE TABLE "TaxVoucher" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "day" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "supplier" TEXT,
    "amount" REAL NOT NULL,
    "rate" REAL NOT NULL DEFAULT 19,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "TaxVoucher_day_idx" ON "TaxVoucher"("day");
