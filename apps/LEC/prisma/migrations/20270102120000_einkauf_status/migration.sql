-- Unbestätigter Zugang (02.01.2027): Bestandsanstieg ohne erkennbare Lieferung zählt erst nach Chris' Bestätigung. Rein additiv, bestehende Einkäufe bleiben bestätigt.
ALTER TABLE "Purchase" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'bestaetigt';
ALTER TABLE "Purchase" ADD COLUMN "bestaetigtAm" DATETIME;
