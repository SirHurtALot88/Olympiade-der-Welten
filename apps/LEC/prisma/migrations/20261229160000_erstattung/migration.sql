-- eBay-Erstattungen je Bestellung und Archiv entfernter Bestellungen (29.12.2026). Rein additiv, neue Tabellen.
CREATE TABLE "Erstattung" (
    "ref" TEXT NOT NULL PRIMARY KEY,
    "netto" REAL NOT NULL,
    "brutto" REAL NOT NULL,
    "gesamt" REAL,
    "erstattetAm" DATETIME NOT NULL,
    "versandt" BOOLEAN NOT NULL DEFAULT true,
    "storniert" BOOLEAN NOT NULL DEFAULT false,
    "positionen" TEXT NOT NULL DEFAULT '[]',
    "grund" TEXT,
    "vorschlag" TEXT NOT NULL,
    "quelle" TEXT,
    "entschiedenAm" DATETIME,
    "zurueckgeholt" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE INDEX "Erstattung_erstattetAm_idx" ON "Erstattung"("erstattetAm");

CREATE TABLE "BestellArchiv" (
    "ref" TEXT NOT NULL PRIMARY KEY,
    "at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "grund" TEXT NOT NULL,
    "daten" TEXT NOT NULL
);
