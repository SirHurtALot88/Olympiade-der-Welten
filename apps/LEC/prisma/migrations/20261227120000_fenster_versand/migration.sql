-- Käuferversand je Verkaufsfenster (27.12.2026). Rein additiv, Standard 0; alte Zeilen bleiben unverändert.
ALTER TABLE "SaleWindow" ADD COLUMN "versand" REAL NOT NULL DEFAULT 0;
