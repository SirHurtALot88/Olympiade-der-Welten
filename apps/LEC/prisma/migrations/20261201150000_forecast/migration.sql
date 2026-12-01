-- CreateTable
CREATE TABLE "EuerMonat" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jahr" INTEGER NOT NULL,
    "monat" INTEGER NOT NULL,
    "umsatz" REAL NOT NULL,
    "wareneinkauf" REAL NOT NULL,
    "gebuehren" REAL NOT NULL,
    "betriebskosten" REAL NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ist',
    "notiz" TEXT,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ForecastSzenario" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "settings" TEXT NOT NULL,
    "adjustments" TEXT NOT NULL,
    "budget" TEXT,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "EuerMonat_jahr_monat_key" ON "EuerMonat"("jahr", "monat");

-- CreateIndex
CREATE UNIQUE INDEX "ForecastSzenario_name_key" ON "ForecastSzenario"("name");
