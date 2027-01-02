-- Rechnungsdatei zu einem Beleg (02.01.2027). Rein additiv.
CREATE TABLE "TaxVoucherFile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "voucherId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "data" BLOB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TaxVoucherFile_voucherId_fkey" FOREIGN KEY ("voucherId") REFERENCES "TaxVoucher" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "TaxVoucherFile_voucherId_idx" ON "TaxVoucherFile"("voucherId");
