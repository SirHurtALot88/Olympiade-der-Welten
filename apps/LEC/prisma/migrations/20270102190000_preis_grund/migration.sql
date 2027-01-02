-- Grund der Preisänderung (02.01.2027, Trash-Regel). Rein additiv, bestehende Einträge bleiben ohne Grund.
ALTER TABLE "PriceChange" ADD COLUMN "reason" TEXT;
