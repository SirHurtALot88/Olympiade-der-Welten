-- Differenzbesteuerung ab 01.01.2027 (Konzept docs/enterich-cards/DIFFERENZBESTEUERUNG_KONZEPT_08_12.md): Töpfe je Bestandsstück und
-- die Steuerart je Bestellung. Rein additiv.
CREATE TABLE "StockLot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "articleId" TEXT NOT NULL,
    "topf" TEXT NOT NULL,
    "menge" INTEGER NOT NULL,
    "rest" INTEGER NOT NULL,
    "ekBrutto" REAL,
    "herkunft" TEXT NOT NULL,
    "purchaseId" TEXT,
    "am" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockLot_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "StockLot_articleId_topf_idx" ON "StockLot"("articleId", "topf");

CREATE TABLE "OrderTax" (
    "ref" TEXT NOT NULL PRIMARY KEY,
    "billbeeId" TEXT,
    "placedAt" DATETIME NOT NULL,
    "expected" INTEGER NOT NULL,
    "vatModeSet" INTEGER,
    "status" TEXT NOT NULL,
    "detail" TEXT,
    "lots" TEXT NOT NULL,
    "updatedAt" DATETIME NOT NULL
);
CREATE INDEX "OrderTax_placedAt_idx" ON "OrderTax"("placedAt");
